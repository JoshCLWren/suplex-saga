"""The slam family: A stays on his feet, lifts B across his chest, turns him over and drives him down in front of
himself. Turns a slam sheet (moves/<move>.sheet.json) into a move spec (moves/<move>.json).

blender -b <copy of wrestlers.blend> -P tools/blender/families/slam.py -- moves/body_slam.sheet.json

Sheet table columns: sheet frame, A torso (+ forward), A turn (degrees towards the camera), A hips (cm, a check
only: his feet stay planted), A knees, A elbows right, left (used when the arm holds nothing), B torso (continuous
forward turn: 0 upright, 90 face down, 180 inverted, 270 face up), B hips (cm above the mat), B fold (hip flexion),
B knees. B's hips ride in front of A's along A's facing, `carry` metres (a table by B's torso angle), so as A turns
towards the camera B comes down across the foreground. Phases: b_air (B's feet leave the mat), release, impact.

Optional (a sheet without them builds exactly as before, #285):
- `step_in`: [sheet frame, A world X offset in cm, right thigh stride in degrees]. Counter-rotate the foot.
- `free_arm_l` and `free_arm_r`: [sheet frame, forward, up, left] aim B's upper arms from the first row until impact.
- `carry_orientation`: [[sheet frame, yaw, roll], ...] degrees about world Z then X, pivoting at B's pelvis.
- `carry_side`: [[sheet frame, cm], ...] B's hips beside A's, along A's left (+) or right (-), so B rides on a shoulder.
- `chest_release_cm`: from b_air on, B's hips move this far further out as the grip column "B against A's chest" goes
  from 1 to 0: held tight, then thrown off the chest.
- `use_elbows`: true bends A's elbows by the table's elbow columns, which show wherever his grips are not at full.
"""

import json
import os
import sys

import bpy
from mathutils import Vector

FAMILIES = os.path.dirname(os.path.abspath(__file__))
HERE = os.path.dirname(FAMILIES)
sys.path.insert(0, HERE)
sys.path.insert(0, FAMILIES)
import common  # noqa: E402
import posing  # noqa: E402
from posing import (aim, bend, bone_world, clear_constraints, grip_point, key, new_action, place,  # noqa: E402
                    place_by_bone, plant, relax_arms, reset, rest_on_mat, surface_target, turn, wrestler)

SHEET = json.load(open(os.path.join(HERE, sys.argv[sys.argv.index('--') + 1])))
TABLE = [tuple(r) for r in SHEET['table']]
GRIPS = [tuple(g) for g in SHEET['grips']]
TIME = [tuple(t) for t in SHEET['timing']]
CARRY = [tuple(c) for c in SHEET['carry']]
CARRY_ADJUST = [tuple(c) for c in SHEET.get('carry_adjust', [[0, 0], [1, 0]])]  # cm by sheet frame
CARRY_ORIENTATION = SHEET.get('carry_orientation')
CARRY_SIDE = [tuple(c) for c in SHEET['carry_side']] if 'carry_side' in SHEET else None
CHEST_RELEASE = SHEET.get('chest_release_cm')
USE_ELBOWS = SHEET.get('use_elbows', False)
SETTLE = SHEET.get('settle')  # from this sheet frame B's hips stay put while A recovers
_settled = {}
P = SHEET['phases']
B_AIR, RELEASE, IMPACT = P['b_air'], P['release'], P['impact']
AX = -0.3
FOOT_FOLLOW = SHEET.get('foot_follow', 0.7)  # A's feet stay flat as his knees bend
REACT = [IMPACT + d for d in (1, 2, 6, 11)]

# Grip points, measured in a neutral standing pose: (fwd, up, left) metres from a bone of the man held, in his frame.
# B faces -X, so his left is towards the camera and his right thigh is the far one.
DEFAULT_SETUP = {
    'stance': {'A': AX, 'B': AX + 0.6},
    'targets': [
        {'id': 'B_upper_back', 'on': 'B', 'bone': 'spine_03', 'offset': [-0.19, 0.02, 0.0]},
        {'id': 'B_far_thigh', 'on': 'B', 'bone': 'thigh_r', 'offset': [-0.1, -0.14, -0.02]},
        {'id': 'A_left_shoulder', 'on': 'A', 'bone': 'spine_03', 'offset': [-0.06, 0.17, 0.16]},
    ],
    'grips': [
        {'id': 'back', 'actor': 'A', 'bone': 'lowerarm_r', 'target': 'B_upper_back', 'chain': 2,
         'elbow': [0.1, -0.2, -0.9]},
        {'id': 'scoop', 'actor': 'A', 'bone': 'lowerarm_l', 'target': 'B_far_thigh', 'chain': 2,
         'elbow': [0.2, -0.7, 0.5]},
        {'id': 'drape', 'actor': 'B', 'bone': 'lowerarm_r', 'target': 'A_left_shoulder', 'chain': 2},
    ],
}
SETUP = {**DEFAULT_SETUP, **SHEET.get('setup', {})}


def lerp1(rows, x):
    return common.lerp_table(rows, x)[0]


A, B = wrestler('A'), wrestler('B')
for ob in (A, B):
    clear_constraints(ob)
new_action(A, SHEET['actions']['A'])
new_action(B, SHEET['actions']['B'])
for ob in (A, B):
    reset(ob)
    place(ob, SETUP['stance'][ob.name[-1]], 0, 0)
MEN = {'A': A, 'B': B}
TARGETS = {t['id']: surface_target(t['id'], MEN[t['on']], t['bone'], tuple(t['offset'])) for t in SETUP['targets']}
GRIP = {g['id']: (g['actor'], grip_point(MEN[g['actor']], g['bone'], TARGETS[g['target']], chain=g.get('chain', 2),
                                         name=g['id'], elbow=tuple(g['elbow']) if g.get('elbow') else None))
        for g in SETUP['grips']}


def pose_A(f, torso, a_turn, knees, elbows=None):
    reset(A)
    step = SHEET.get('step_in')
    dx, stride = common.lerp_table(step, f) if step else (0, 0)
    place(A, AX + dx / 100, 0, 0)
    turn(A, -a_turn)
    relax_arms(A)
    if USE_ELBOWS and elbows is not None:  # the forearms fold up; the grips pull them where they hold
        for s, deg in zip(('r', 'l'), elbows):
            bend(A, 'lowerarm_' + s, -deg)
    if torso >= 0:
        bend(A, 'spine_01', torso * 0.6)
        bend(A, 'spine_03', torso * 0.4)
    else:
        bend(A, 'spine_02', torso * 0.5)
        bend(A, 'spine_03', torso * 0.5)
    bend(A, 'neck_01', -torso * 0.3)  # eyes stay on B
    for s in ('l', 'r'):
        bend(A, 'thigh_' + s, -knees * 0.8)
        bend(A, 'calf_' + s, knees * 1.5)
        bend(A, 'foot_' + s, -knees * FOOT_FOLLOW)
    if stride:
        bend(A, 'thigh_r', -stride)
        bend(A, 'foot_r', stride)
    plant(A, ('ball_l', 'ball_r'))
    rest_on_mat(A, 'Body_A', only_if_below=True)


def pose_B(f, torso, hips, fold, knees, chest=1.0):
    reset(B)
    relax_arms(B)
    if SETTLE is not None and f >= SETTLE and 'xy' in _settled:
        ground = _settled['xy']
    else:
        ahead = lerp1(CARRY, torso) + lerp1(CARRY_ADJUST, f) / 100
        if CHEST_RELEASE is not None and f >= B_AIR:
            ahead += (1 - chest) * CHEST_RELEASE / 100
        fwd = posing.axis(A, 'fwd')
        fwd = Vector((fwd.x, fwd.y, 0)).normalized()
        pelvis_a = bone_world(A, 'pelvis')
        ground = Vector((pelvis_a.x, pelvis_a.y, 0)) + fwd * ahead
        if CARRY_SIDE is not None:
            left = posing.axis(A, 'left')
            ground += Vector((left.x, left.y, 0)).normalized() * lerp1(CARRY_SIDE, f) / 100
        if SETTLE is not None and f >= SETTLE:
            _settled['xy'] = ground.copy()
    target = ground + Vector((0, 0, hips / 100))
    place_by_bone(B, 'pelvis', target, -torso)
    if CARRY_ORIENTATION:
        yaw, roll = common.lerp_table(CARRY_ORIENTATION, f)
        if yaw:
            turn(B, yaw)
        if roll:
            posing.roll(B, roll)
        if yaw or roll:
            posing.move_bone_to(B, 'pelvis', target)
    for s, extra in (('l', 0), ('r', 6)):  # a little asymmetry so the legs have weight
        bend(B, 'thigh_' + s, -(fold + extra))
        bend(B, 'calf_' + s, knees + extra)
    bend(B, 'neck_01', 10 + 30 * min(1.0, max(0.0, (f - RELEASE) / 4)))  # chin tucks before the bump
    for side in ('l', 'r'):
        reach = SHEET.get('free_arm_' + side)
        if reach and reach[0][0] <= f < IMPACT:
            aim(B, 'upperarm_' + side, *common.lerp_table(reach, f))
    if f >= IMPACT:  # arms slap the mat, flung out
        out = min(1.0, (f - IMPACT + 1) / 2)
        for s, side in (('l', 1), ('r', -1)):
            aim(B, 'upperarm_' + s, fwd=0.1, up=0.5 * out - 1 * (1 - out), left=0.9 * side)
    if f < B_AIR:
        plant(B)
        rest_on_mat(B, 'Body_B', only_if_below=True)
    elif f >= IMPACT:
        rest_on_mat(B, 'Body_B', 0.04 * common.pulse(f, IMPACT + 6, 3))
    else:
        rest_on_mat(B, 'Body_B', only_if_below=True)


posing.measure_rest(A)
# A key on every output frame: in a move this fast, frames filled in between keys let feet slip into the mat.
EVERY = [1 + 2 * k for k in range(int(common.out_frame(TIME, TABLE[-1][0])) + 1)]
frames = sorted({r[0] for r in TABLE} | {g[0] for g in GRIPS} | set(REACT) | set(EVERY))
done, keys = set(), []
for f in frames:
    out = common.out_frame(TIME, f)
    if out in done:
        continue
    done.add(out)
    a_torso, a_turn, _a_hips, a_knees, er, el, b_torso, b_hips, b_fold, b_knees = common.lerp_table(TABLE, f)
    back, scoop, drape, chest = common.lerp_table(GRIPS, f)
    influence = {'back': back, 'scoop': scoop, 'drape': drape}
    for gid, (_actor, c) in GRIP.items():  # grips first: placing a man on the mat measures these arms
        c.influence = influence[gid]
    ops_a = common.record(pose_A, f, a_torso, a_turn, a_knees, (er, el))
    key(A, out, [c for actor, c in GRIP.values() if actor == 'A'])
    ops_b = common.record(pose_B, f, b_torso, b_hips, b_fold, b_knees, chest)
    key(B, out, [c for actor, c in GRIP.values() if actor == 'B'])
    keys.append({'sheet': f, 'frame': out, 'grips': {k: round(v, 7) for k, v in influence.items()},
                 'A': ops_a, 'B': ops_b})

print('MOVE', SHEET['move'], len(done), 'keys over', common.out_frame(TIME, TABLE[-1][0]), 'frames at 30fps')
common.write_spec(HERE, SHEET, 'slam', SETUP, keys)
bpy.ops.wm.save_mainfile()
