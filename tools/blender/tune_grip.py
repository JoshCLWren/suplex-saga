"""Finds where a grip should hold so the gripping arm touches the other man without sinking into him.

blender -b tools/blender/wrestlers.blend -P tools/blender/tune_grip.py -- moves/snap_suplex.json facelock facelock
    (move spec, grip id, the rules contact it must satisfy)

Builds the move once, then moves the grip's target point in a grid around where it is and scores each spot on the
frames where the contact holds: the arm should touch (gap within the contact tolerance) and no part of the arm should
sink more than 3 cm into the other man. Prints the best spot as a sheet `setup.targets` offset. A development tool:
it suggests, a person (or agent) puts the number in the sheet and reviews the render.
"""

import itertools
import json
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import movespec  # noqa: E402
import posing  # noqa: E402
import proxies  # noqa: E402
import rules  # noqa: E402

SINK_OK = 0.03


def capsules(men):
    out = {}
    for n, ob in men.items():
        out[n] = {name: {'a': list(proxies._point(ob, a)), 'b': list(proxies._point(ob, b))}
                  for name, (a, b, _g) in proxies.PROXIES.items()}
    return {'actors': {n: {'proxies': p} for n, p in out.items()}}


def score(men, radii, frames, contact, allowed, tol):
    src, dst = rules._parts(contact['a']), rules._parts(contact['b'])
    limb_actor = src[0][0]
    other = 'B' if limb_actor == 'A' else 'A'
    limb = {p for _, p in src}
    side = sorted(limb)[0][-1]
    limb |= {f'upperarm_{side}', f'forearm_{side}', f'hand_{side}'}
    total, worst_gap, worst_sink = 0.0, -9.0, 0.0
    for f in frames:
        bpy.context.scene.frame_set(f)
        fr = capsules(men)
        gap = min(rules.capsule_gap(radii, sa, sp, da, dp, fr) for sa, sp in src for da, dp in dst)
        worst_gap = max(worst_gap, gap)
        total += max(0.0, gap - tol) * 4
        for lp in limb:
            for op in fr['actors'][other]['proxies']:
                pair = tuple(sorted((f'{limb_actor}.{lp}', f'{other}.{op}')))
                if pair in allowed:
                    continue
                sink = -rules.capsule_gap(radii, limb_actor, lp, other, op, fr)
                worst_sink = max(worst_sink, sink)
                total += max(0.0, sink - SINK_OK)
    return total, worst_gap, worst_sink


def offset_in_setup(spec, men, target_id):
    """The target's (fwd, up, left) offset from its bone, in the neutral standing pose the sheet measures in."""
    t = next(t for t in spec['setup']['targets'] if t['id'] == target_id)
    for n, ob in men.items():
        posing.reset(ob)
        posing.place(ob, spec['setup']['stance'][n], 0, 0)
    owner, e = men[t['on']], bpy.data.objects[target_id]
    bpy.context.view_layer.update()
    d = e.matrix_world.translation - posing.bone_world(owner, t['bone'])
    return [round(d.dot(posing.axis(owner, a)), 3) for a in ('fwd', 'up', 'left')]


def main():
    argv = sys.argv[sys.argv.index('--') + 1:]
    spec = movespec.load(argv[0])
    grip_id, contact_id = argv[1], argv[2]
    rules_spec = json.load(open(os.path.join(HERE, spec['rules'])))
    contact = next(c for c in rules_spec['contacts'] if c['id'] == contact_id)
    allowed = {tuple(sorted((o['a'], o['b']))) for o in rules_spec.get('allowed_overlap', [])}
    tol = contact.get('max_gap', rules.DEFAULT_TOLERANCES['contact_gap'])
    movespec.build(spec)
    men = {n: bpy.data.objects['Wrestler_' + n] for n in 'AB'}
    radii = {n: proxies.measure_radii(ob, bpy.data.objects['Body_' + n]) for n, ob in men.items()}
    fps = bpy.context.scene.render.fps
    frames = [k['frame'] for k in spec['keys']
              if contact.get('from_ms', 0) <= k['frame'] * 1000 / fps <= contact.get('to_ms', 1e9)]
    target_id = next(g['target'] for g in spec['setup']['grips'] if g['id'] == grip_id)
    e = bpy.data.objects[target_id]
    home = Vector(e.location)
    base = score(men, radii, frames, contact, allowed, tol)
    print(f'TUNE {grip_id}: now score {base[0]:.3f}, worst gap {base[1] * 100:.1f} cm, worst sink {base[2] * 100:.1f} cm,'
          f' {len(frames)} frames')
    best = (base[0], Vector((0, 0, 0)), base)
    step = 0.08
    for _round in range(5):
        centre = best[1]
        for d in itertools.product((-step, 0, step), repeat=3):
            cand = centre + Vector(d)
            e.location = home + cand
            bpy.context.view_layer.update()
            sc = score(men, radii, frames, contact, allowed, tol)
            if sc[0] < best[0] - 1e-6:
                best = (sc[0], cand, sc)
        step /= 2
    e.location = home + best[1]
    bpy.context.view_layer.update()
    off = offset_in_setup(spec, men, target_id)
    _, g, sk = best[2]
    print(f'TUNE {grip_id}: best score {best[0]:.3f}, worst gap {g * 100:.1f} cm, worst sink {sk * 100:.1f} cm')
    print('TUNED', json.dumps({'id': target_id, 'offset': off}))


main()
