"""Proves the validator: every rule has a deliberately broken animation that must fail it and a legitimate one
that must pass it.

tools/blender/tests/run.sh   (exit code 0 only if every fixture behaves)
"""

import json
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import posing as P  # noqa: E402
import validate  # noqa: E402

A, B = P.wrestler('A'), P.wrestler('B')
N = 10  # frames per fixture
FAR = 1.6  # B stands out of the way unless a fixture needs him


def fresh():
    for ob in (A, B):
        P.clear_constraints(ob)
        P.new_action(ob, 'fixture_' + ob.name[-1])


def stand(ob, x, z=0.0, flip=0.0):
    P.reset(ob)
    P.place(ob, x, z, flip)
    P.relax_arms(ob)


def hold(build):
    """Key the same pose on every frame (build(frame) poses both men)."""
    for f in range(N + 1):
        build(f)
        P.key(A, f)
        P.key(B, f)


def standing_pair(a_x=-0.6, b_x=FAR, a_z=0.0):
    def build(_f):
        stand(A, a_x, a_z)
        stand(B, b_x)
    return build


def fx_floating():
    spec = {}
    return spec, standing_pair(a_z=0.15), standing_pair(), ('floating', 'error')


def fx_sinking():
    return {}, standing_pair(a_z=-0.12), standing_pair(), ('ground_penetration', 'error')


def fx_support():
    spec = {'airborne': [{'actor': 'A'}], 'support': [{'actor': 'A', 'min_feet': 1}]}

    def one_leg(_f):
        stand(A, -0.6)
        P.bend(A, 'thigh_r', -60)
        P.bend(A, 'calf_r', 70)
        stand_b()

    def stand_b():
        stand(B, FAR)
    return spec, standing_pair(a_z=0.3), one_leg, ('support', 'error')


def fx_foot_slide():
    spec = {'planted': [{'actor': 'A', 'foot': 'foot_l'}]}

    def sliding(f):
        stand(A, -0.6 + 0.04 * f)
        stand(B, FAR)
    return spec, sliding, standing_pair(), ('planted_foot', 'error')


def fx_contact():
    spec = {'contacts': [{'id': 'grip', 'a': 'A.hand_r|A.forearm_r', 'b': 'B.torso_lower', 'max_gap': 0.06}]}
    holds = {}

    def apart(_f):
        stand(A, -0.32)
        stand(B, 0.32)
        holds.setdefault('c', None)

    def gripping(_f):
        stand(A, -0.32)
        stand(B, 0.32)
        if 'c' not in holds or holds['c'] is None:
            holds['c'] = P.grip(A, 'lowerarm_r', B, 'pelvis')
    return spec, apart, gripping, ('contact', 'error')


def fx_bodies():
    return {}, standing_pair(a_x=-0.05, b_x=0.05), standing_pair(a_x=-0.6, b_x=0.6), ('body_penetration', 'error')


def fx_first_impact():
    spec = {'airborne': [{'actor': 'B'}], 'first_impact': {'actor': 'B', 'expected': ['torso_upper'],
                                                           'forbidden': ['head']}}

    def head_first(f):
        stand(A, -1.6)
        P.reset(B)
        P.relax_arms(B)
        P.place_by_bone(B, 'Head', (1.0, 0, 1.0 - 0.1 * f), -180)

    def back_first(f):
        stand(A, -1.6)
        P.reset(B)
        P.relax_arms(B)
        P.bend(B, 'neck_01', 45)  # chin tucked keeps the head off the mat
        P.place_by_bone(B, 'spine_03', (1.0, 0, 1.0 - 0.1 * f), -262)
    return spec, head_first, back_first, ('first_impact', 'error')


def fx_hang():
    spec = {'airborne': [{'actor': 'B'}], 'continuous_inversion': {'actor': 'B', 'max_hold_frames': 2}}

    def turn(angles):
        def build(f):
            stand(A, -1.6)
            P.reset(B)
            P.relax_arms(B)
            P.place_by_bone(B, 'pelvis', (0.8, 0, 1.6), angles[f])
        return build
    hanging = [-90, -120, -150, -180, -180, -180, -180, -180, -210, -240, -270]
    steady = [-90 - 18 * f for f in range(N + 1)]
    return spec, turn(hanging), turn(steady), ('continuous_inversion', 'warning')


def fx_pop():
    def popping(f):
        stand(A, -0.6 + (0.4 if f == 5 else 0.0))
        stand(B, FAR)
    return {}, popping, standing_pair(), ('pop', 'warning')


FIXTURES = [fx_floating, fx_sinking, fx_support, fx_foot_slide, fx_contact, fx_bodies, fx_first_impact, fx_hang,
            fx_pop]


def check(spec, build, rule, severity):
    fresh()
    hold(build)
    rep = validate.run(spec, None, range(0, N + 1))
    return [r for r in rep['results'] if r['rule'] == rule and r['severity'] == severity], rep


def corner_replay():
    import movespec
    import ring_corner
    from bpy_extras.object_utils import world_to_camera_view
    from mathutils import Vector

    scene = bpy.context.scene
    cam = scene.camera

    def snapshot():
        return (tuple(cam.location), cam.data.ortho_scale,
                {o.name: tuple(map(tuple, o.matrix_world)) for o in scene.objects if o.get('saga_corner')})

    original = snapshot()
    spec = movespec.load('tests/corner.json')
    rules = json.load(open(os.path.join(HERE, 'corner.rules.json')))
    movespec.build(spec)
    built = snapshot()
    assert len(built[2]) == 6
    surfaces = ring_corner.sample()
    assert abs(surfaces['pad']['max'][2] - 1.35) < 1e-5
    for name, y in [('near', -.45), ('far', .45)]:
        assert (Vector(surfaces[name]['point']) - Vector((.3, y, 1.325))).length < 1e-5
    for point in [(-.4, 0, 3.3), (1.1, 0, 3.3), (4.2, 0, 0), (0, 0, 0)]:
        view = world_to_camera_view(scene, cam, Vector(point))
        assert 0 < view.x < 1 and 0 < view.y < 1, view
    del spec['setup']['ring']
    movespec.build(spec)
    assert snapshot() == original
    movespec.build(movespec.load('tests/corner.json'))
    assert snapshot() == built
    rep = validate.run(rules, None)
    assert rep['summary']['pass'], rep
    for x, expected in [(.08, 'planted_foot'), (.7, 'support')]:
        spec = movespec.load('tests/corner.json')
        spec['keys'][1]['A'][0][1] = x
        movespec.build(spec)
        rep = validate.run(rules, None)
        assert any(r['rule'] == expected and r['frames'] == [2] for r in rep['results']), rep
    print('FIXTURE ok   corner replay, framing, elevated stance, sliding and unsupported boots')


def main():
    failures = 0
    for fx in FIXTURES:
        spec, broken, ok, (rule, severity) = fx()
        hit, _ = check(spec, broken, rule, severity)
        miss, rep_ok = check(spec, ok, rule, severity)
        good = bool(hit) and not miss
        failures += not good
        print(f"FIXTURE {'ok  ' if good else 'FAIL'} {fx.__name__:18} broken -> {rule}/{severity}: "
              f"{'caught' if hit else 'MISSED'}; legit -> {'clean' if not miss else 'FALSE ALARM ' + str(miss[0]['frames'])}")
        if not good and miss:
            print('    legit report:', [(r['rule'], r['severity'], r['frames'][:4], r['detail']) for r in rep_ok['results']])
    corner_replay()
    print(f'FIXTURES {len(FIXTURES) + 1 - failures}/{len(FIXTURES) + 1} behave')
    sys.exit(1 if failures else 0)


main()
