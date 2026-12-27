"""Top-rope diving family: a supported load, explicit flight arc, chest impact and grounded recovery."""
import json
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [HERE, os.path.dirname(__file__)]
import common
import movespec
import posing
import proxies
import ring_corner
import rules
from posing import bone_world, clear_constraints, key, new_action, reset, wrestler


def canon(value):
    if isinstance(value, float):
        return round(value, 4) or 0.0
    if isinstance(value, list):
        return [canon(v) for v in value]
    if isinstance(value, dict):
        return {k: canon(v) for k, v in value.items()}
    return value


def recorded(fn):
    def run(ob, *args, **kw):
        recording = posing.RECORD
        if recording is None:
            return fn(ob, *args, **kw)
        step = canon(posing._op(fn.__name__, ob, args, kw))
        recording.append((posing._actor(ob), step))
        posing.RECORD = None
        try:
            return movespec.run_step(ob, step)
        finally:
            posing.RECORD = recording
    return run


aim, bend, place, shift, turn, fist, relax_arms, rest_on_mat = map(
    recorded, (posing.aim, posing.bend, posing.place, posing.shift, posing.turn,
               posing.fist, posing.relax_arms, posing.rest_on_mat))
common.aim = aim
SHEET = json.load(open(os.path.join(HERE, sys.argv[sys.argv.index('--') + 1])))
FIT = SHEET['fit']
A, B = wrestler('A'), wrestler('B')
BODY = {n: bpy.data.objects['Body_' + n] for n in 'AB'}
ring_corner.setup(True)
SURFACES = ring_corner.sample()
SETUP = {'stance': {'A': 0, 'B': FIT['b_pelvis'][0]}, 'ring': 'corner', 'targets': [], 'grips': []}
for n, ob in (('A', A), ('B', B)):
    clear_constraints(ob)
    new_action(ob, SHEET['actions'][n])
    reset(ob)
    place(ob, SETUP['stance'][n])
RADII = {n: proxies.measure_radii(ob, BODY[n]) for n, ob in (('A', A), ('B', B))}
BOOT = proxies._sole_indices(BODY['A'])
reset(A)
place(A, 0)
REST = {s: bone_world(A, 'foot_' + s) - bone_world(A, 'ball_' + s) for s in 'lr'}
BALL_Z = {s: bone_world(A, 'ball_' + s).z - min(proxies._mesh_world(BODY['A'])[BOOT['toes_' + s], 2])
          for s in 'lr'}


def ease(t):
    t = max(0, min(1, t))
    return t * t * (3 - 2 * t)


def pelvis(ob, target):
    shift(ob, *(Vector(target) - bone_world(ob, 'pelvis')))


def direction(ob, bone, v):
    aim(ob, bone, **common.frame_vec(ob, Vector(v).normalized()))


def row(f):
    return dict(zip(SHEET['columns'][1:], common.lerp_table(SHEET['table'], f)))


def pose_b(f, r):
    reset(B)
    place(B, 0, 0, 90)
    turn(B, FIT['b_yaw'])
    curl = 270 - r['B torso']
    for bone, scale in [('spine_01', .45), ('spine_02', .35), ('spine_03', .2)]:
        bend(B, bone, curl * scale)
    bend(B, 'neck_01', 4 + curl * .55)
    for s, sign in [('r', -1), ('l', 1)]:
        bend(B, 'thigh_' + s, -r['B hips'])
        bend(B, 'calf_' + s, r['B knee ' + s])
        if curl > 0:
            w = min(1, curl / 22)
            hip = bone_world(B, 'thigh_' + s)
            knee = bone_world(B, 'calf_' + s)
            direction(B, 'thigh_' + s, (knee - hip).normalized().lerp(Vector((-.85,-.38,.19 + .10*w)).normalized(), w))
            old = (bone_world(B, 'foot_' + s) - bone_world(B, 'calf_' + s)).normalized()
            direction(B, 'calf_' + s, old.lerp(Vector((-.58, -.45, .3 + curl / 100)).normalized(), w))
        react = ease(curl / 20)
        direction(B, 'upperarm_' + s, Vector((.3, .82 * sign, .02 + .10 * react)))
        direction(B, 'lowerarm_' + s, Vector((.70, .45 * sign, .02 + .10 * react)))
        fist(B, s, 0)
    pelvis(B, FIT['b_pelvis'])
    rest_on_mat(B, 'Body_B')


def feet(target_z, f, toe_rise=0):
    for s, sign in [('r', -1), ('l', 1)]:
        ball = Vector((FIT['foot_x'], sign * FIT['half_stance'], target_z + BALL_Z[s]))
        angle = math.radians(toe_rise)
        ankle_off = Vector((REST[s].x * math.cos(angle) + REST[s].z * math.sin(angle), REST[s].y,
                            -REST[s].x * math.sin(angle) + REST[s].z * math.cos(angle)))
        ankle = ball + ankle_off
        common.two_bone(A, 'thigh_' + s, 'calf_' + s, 'foot_' + s, ankle, Vector((1, .06 * sign, 0)))
        direction(A, 'foot_' + s, ball - bone_world(A, 'foot_' + s))
        # Correct the actual sole height, not the foot bone approximation.
        low = min(proxies._mesh_world(BODY['A'])[BOOT['foot_' + s], 2])
        if abs(low - target_z) > .003:
            ankle.z += target_z - low
            common.two_bone(A, 'thigh_' + s, 'calf_' + s, 'foot_' + s, ankle, Vector((1, .06 * sign, 0)))
            direction(A, 'foot_' + s, ball - bone_world(A, 'foot_' + s))


def arms(f, r):
    fwd, up, left = [posing.axis(A, k) for k in ('fwd', 'up', 'left')]
    ang = math.radians(r['A arms'])
    e = math.radians(r['A elbows'])
    for s, sign in [('r', -1), ('l', 1)]:
        # During load hands reach backward; launch sweeps forward and then spread.
        forward = -.5 * ease((f - 30) / 12) * (1 - ease((f - 42) / 10)) + .4 * ease((f - 42) / 14)
        side = left * sign
        u = (-up * math.cos(ang) + side * math.sin(ang) + fwd * forward).normalized()
        p = (fwd * .65 - up * .35 - side * .10)
        p = (p - u * p.dot(u)).normalized()
        fore = u * math.cos(e) + p * math.sin(e)
        direction(A, 'upperarm_' + s, u)
        direction(A, 'lowerarm_' + s, fore)
        if f <= 12:
            w = 1 - ease((f - 8) / 4)
            target = Vector(SURFACES['near' if s == 'r' else 'far']['point'])
            # The hand capsule extends beyond the wrist; leave room to grasp rope.
            target -= Vector((.065, .028 * sign, 0))
            target = bone_world(A, 'hand_' + s).lerp(target, w)
            common.two_bone(A, 'upperarm_' + s, 'lowerarm_' + s, 'hand_' + s, target, Vector((-.45, sign, .25)))
            direction(A, 'hand_' + s, Vector((.8, .4 * sign, -.15)))
        fist(A, s, .15 if f < 104 else 0)


def gap(pa, pb):
    p, q = proxies.PROXIES[pa], proxies.PROXIES[pb]
    a1, a2 = [proxies._point(A, n) for n in p[:2]]
    b1, b2 = [proxies._point(B, n) for n in q[:2]]
    return rules.seg_seg_dist(a1, a2, b1, b2) - RADII['A'][pa] - RADII['B'][pb]


def fit_chest():
    # Keep the actual torso capsules tangent at impact, not a fixed pelvis height.
    def chest_gap():
        return min(gap(pa, pb) for pa in ('chest',) for pb in ('chest','torso_lower'))
    for _ in range(10):
        g = chest_gap()
        if abs(g + FIT['landing_chest_depth']) < .003:
            break
        shift(A, 0, 0, -(g + FIT['landing_chest_depth']) * .85)


def pose_a(f, r):
    reset(A)
    ground = f <= 52
    if ground:
        root_tilt = r['A torso'] * ease((f - 42) / 10)
        place(A, 0, 0, root_tilt)
        torso = r['A torso'] + 47 * (1 - ease((f - 8) / 14))
        for bone, scale in [('spine_01', .4), ('spine_02', .35), ('spine_03', .25)]:
            bend(A, bone, (torso - root_tilt) * scale)
        z = FIT['rope_load_z'] + (r['A z'] - FIT['rope_load_z']) * ease((f - 8) / 14)
        pelvis(A, (r['A x'], 0, z))
        feet(1.35, f, 30 * ease((f - 47) / 5))
        arms(f, r)
        return
    arc = ease((f - 99) / 5) * (1 - ease((f - 147) / 10))
    place(A, 0, 0, r['A torso'] + 27 * arc)
    turn(A, -32 * ease((f - 82) / 22) * (1 - ease((f - 142) / 30)))
    bend(A, 'spine_02', -12 * arc)
    bend(A, 'spine_03', -23 * arc)
    bend(A, 'neck_01', -18 - 22 * arc)
    bend(A, 'Head', -12 * arc)
    for s in 'lr':
        bend(A, 'thigh_' + s, -r['A hips'] + 12 * arc)
        bend(A, 'calf_' + s, r['A knee ' + s] + 10 * arc)
        bend(A, 'foot_' + s, -r['A knee ' + s] * .22)
    y = FIT['land_y'] * ease((f - 52) / 48)
    if f >= 140:
        y += FIT['recovery_side'] * ease((f - 140) / 18)
    x = r['A x'] + .16 * ease((f - 94) / 10) * (1 - ease((f - 142) / 24))
    z = r['A z'] + .23 * ease((f - 140) / 8) * (1 - ease((f - 154) / 24))
    pelvis(A, (x, y, z))
    arms(f, r)
    if 104 <= f <= 140:
        fit_chest()
        # After impact the forearms rest beside B. At initial contact leave 2 cm
        # of clearance, then settle the wrists outside B's silhouette.
        for s, sign in [('r', -1), ('l', 1)]:
            sh = bone_world(A, 'upperarm_' + s)
            target = Vector((sh.x + (.12 if s == 'r' else .38), sh.y + (.42 if s == 'r' else .09) * sign, .075 if f >= 106 else .115))
            common.two_bone(A, 'upperarm_' + s, 'lowerarm_' + s, 'hand_' + s, target, Vector((.25, sign, -.55)))
            direction(A, 'hand_' + s, Vector((1,.2 * sign,.30 - .13 * ease((f - 130) / 10))))
    elif f > 140:
        # Peel the torso away, draw knees in while moving clear, then plant
        # the feet. Steer the knee directly until the recovery can use a
        # stable two-link stance, avoiding a knee-pole reversal at release.
        tuck = ease((f - 148) / 12)
        hold = ease((f - 140) / 4) * (1 - ease((f - 148) / 6))
        stand = ease((f - 158) / 15)
        for s, sign in [('r', -1), ('l', 1)]:
            hip = bone_world(A, 'thigh_' + s)
            old = (bone_world(A, 'calf_' + s) - hip).normalized().lerp(Vector((-.82, -.12, .35)).normalized(), hold)
            knee = Vector((hip.x + .12, y + .19 * sign, .11))
            direction(A, 'thigh_' + s, old.lerp((knee - hip).normalized(), tuck))
            old = (bone_world(A, 'foot_' + s) - bone_world(A, 'calf_' + s)).normalized().lerp(Vector((-.62, -.35, .42)).normalized(), hold)
            direction(A, 'calf_' + s, old.lerp(Vector((-.92, -.13, -.07)).normalized(), tuck))
            if stand:
                ball = Vector((r['A x'] + .14, y + .16 * sign, BALL_Z[s]))
                ankle = bone_world(A, 'foot_' + s).lerp(ball + REST[s], stand)
                common.two_bone(A, 'thigh_' + s, 'calf_' + s, 'foot_' + s, ankle, Vector((1, .25 * sign, 0)))
                direction(A, 'foot_' + s, (bone_world(A,'ball_'+s)-bone_world(A,'foot_'+s)).normalized().lerp((ball - bone_world(A, 'foot_' + s)).normalized(), stand))
        push = 1 - ease((f - 153) / 14)
        if push:
            for s, sign in [('r', -1), ('l', 1)]:
                sh = bone_world(A, 'upperarm_' + s)
                blend = ease((f - 140) / 10)
                old = Vector((sh.x + (.12 if s == 'r' else .38), sh.y + (.42 if s == 'r' else .09) * sign, .075))
                target = old.lerp(Vector((sh.x + .12, sh.y - .25, .08)), blend)
                target = bone_world(A, 'hand_' + s).lerp(target, push)
                common.two_bone(A, 'upperarm_' + s, 'lowerarm_' + s, 'hand_' + s, target, Vector((0, sign, -.4)))
                direction(A, 'hand_' + s, Vector((1,.1*sign,.15)))
        rest_on_mat(A, 'Body_A')
    elif f < 104:
        if f >= 98:
            sh = bone_world(A, 'upperarm_l')
            w = ease((f - 98) / 6)
            target = bone_world(A, 'hand_l').lerp(Vector((sh.x + .38, sh.y + .09, sh.z + .05)), w)
            common.two_bone(A, 'upperarm_l', 'lowerarm_l', 'hand_l', target, Vector((.25,1,-.55)))
        rest_on_mat(A, 'Body_A', .05, only_if_below=True)


keys = []
for out in range(99):
    f = 1 + 2 * out if out < 26 else 2 * out
    r = row(f)
    b = common.record(pose_b, f, r)
    a = common.record(pose_a, f, r)
    key(A, out)
    key(B, out)
    keys.append({'sheet': f, 'frame': out, 'grips': {}, 'order': ['B','A'], 'A': a, 'B': b})
common.write_spec(HERE, SHEET, 'diving', SETUP, canon(keys))
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_mainfile()
