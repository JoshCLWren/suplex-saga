"""Snap suplex, from Astra's move sheet (docs/moves/snap_suplex.md): master keyframe table + grip schedule.

blender -b tools/blender/wrestlers.blend -P tools/blender/moves/snap_suplex.py   (saves the .blend)

The sheet is at 60 fps; we key at 30, so sheet frame f lands on f // 2.
Torso angle = pelvis-to-shoulder tilt from upright. A: + bends forward, - falls back. B: 0..270 turns over.
B's head rides a contact point under A's left armpit until the grips let go, so both men turn
around the moving contact near their shoulders, not around a fixed point.
"""

import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import posing  # noqa: E402
from posing import (aim, axis, grip_point, plant, relax_arms, rest_on_mat, surface_target, bend, bone_world, clear_constraints, grip, key, new_action, place,  # noqa: E402
                    place_by_bone, reset, wrestler)

# sheet frame, A torso, B torso, A knees, B knees
TABLE = [
    (1, 10, 45, 15, 25), (8, 15, 65, 18, 25), (16, 20, 80, 20, 28), (22, 25, 85, 45, 32),
    (26, 30, 90, 58, 35), (28, 30, 90, 62, 35), (31, 18, 95, 40, 30), (34, 5, 110, 15, 22),
    (36, -8, 125, 8, 18), (39, -20, 145, 22, 15), (42, -34, 165, 32, 15), (44, -44, 180, 38, 15),
    (46, -53, 198, 38, 18), (49, -66, 222, 34, 20), (52, -78, 246, 26, 22), (54, -85, 258, 18, 24),
    (56, -89, 267, 10, 26), (59, -90, 270, 8, 30), (63, -86, 266, 14, 38), (68, -89, 269, 10, 30),
    (76, -80, 262, 12, 34), (96, -60, 265, 18, 40),
]
# sheet frame -> (facelock, waist grip, draped arm) influence
GRIPS = [(1, 1, 0, 1), (8, 1, 0, 1), (16, 1, 1, 1), (44, 1, 1, 1), (46, 1, 1, .8), (49, .7, .6, .5), (53, .3, .2, 0),
         (56, 0, 0, 0), (96, 0, 0, 0)]
SWEEP = {26: 25, 28: 28, 31: 10}  # A's rear (right) leg swings back before the launch
AX = 0.0
RELEASE = 49  # B's head leaves the facelock anchor here and flies past A's head to the landing spot
# Astra's V4 timing (1.5 s): sheet frame -> output frame at 30 fps
TIME = [(1, 0), (16, 7.5), (28, 13.5), (36, 18), (44, 21), (54, 25.5), (56, 27), (63, 33), (96, 45)]
REACT = [57, 58, 60, 61, 66, 70, 86]  # extra keys for the impact and selling


def out_frame(f):
    for (a, x), (b, y) in zip(TIME, TIME[1:]):
        if a <= f <= b:
            return round(x + (y - x) * (f - a) / (b - a))
    return round(TIME[-1][1])


def pulse(f, peak, width):
    return max(0.0, 1 - abs(f - peak) / width)


def lerp_table(rows, f):
    for a, b in zip(rows, rows[1:]):
        if a[0] <= f <= b[0]:
            t = (f - a[0]) / (b[0] - a[0])
            return [x + (y - x) * t for x, y in zip(a[1:], b[1:])]
    return list(rows[-1][1:]) if f > rows[-1][0] else list(rows[0][1:])


A, B = wrestler('A'), wrestler('B')
for ob in (A, B):
    clear_constraints(ob)
new_action(A, 'SnapSuplex_A')
new_action(B, 'SnapSuplex_B')
# Grip targets sit on the skin, measured in a neutral standing pose: under B's upper chest (his chest faces the
# mat while he is folded, so "front" is his fwd), B's left hip, and A's upper back behind his right shoulder.
for ob, x in ((A, -0.3), (B, 0.3)):
    reset(ob)
    place(ob, x, 0, 0)
chest = surface_target('B_chest_grip', B, 'spine_03', (0.16, 0.05, 0.0))
hip = surface_target('B_waistband', B, 'pelvis', (0.0, 0.05, 0.17))
back = surface_target('A_upper_back', A, 'spine_03', (-0.15, 0.08, -0.12))
facelock = grip_point(A, 'lowerarm_l', chest, name='facelock', elbow=(0.3, 0.6, 0.5))
waist = grip_point(A, 'lowerarm_r', hip, chain=2, name='waist', elbow=(-0.2, 0.0, -0.8))
drape = grip_point(B, 'lowerarm_l', back, name='drape')


def pose_A(f, torso, knees):
    reset(A)
    curl = 0.0
    if f >= 59:  # landed: stay flat on the mat and sit up by bending at the waist, not by tilting
        curl, torso = max(0.0, 90 + torso), -90.0
    fall = min(0.0, torso)
    lie = -fall / 90.0
    place(A, AX + 0.32 * lie, 0.11 * lie, fall)
    relax_arms(A)
    if torso > 0:
        bend(A, 'spine_01', torso * 0.6)
        bend(A, 'spine_03', torso * 0.4)
        bend(A, 'neck_01', 10)  # chin tucked
    else:
        arch = 20 * min(1.0, lie * 2.5) * (1 - lie * 0.6)
        bend(A, 'spine_03', -arch)
        bend(A, 'neck_01', 18 * lie)  # chin to chest before landing
    for s in ('l', 'r'):
        bend(A, 'thigh_' + s, -knees * 0.8)
        bend(A, 'calf_' + s, knees * 1.5)
        bend(A, 'foot_' + s, -knees * 0.5)
    sweep = SWEEP.get(f, 0)
    if sweep:
        bend(A, 'thigh_r', sweep)
        bend(A, 'calf_r', sweep * 1.5)
    kick = 32 * pulse(f, 58, 3)  # legs kick up from the landing
    if kick:
        for s in ('l', 'r'):
            bend(A, 'thigh_' + s, -kick)
    if curl:
        for bone, share in (('spine_01', .5), ('spine_02', .3), ('spine_03', .2)):
            bend(A, bone, curl * share)
        bend(A, 'neck_01', curl * 0.4)  # head lifts as he curls up
    if f < 36:
        plant(A, ('ball_l',) if sweep else ('ball_l', 'ball_r'))
    elif f >= 56:
        rest_on_mat(A, 'Body_A')
    elif f >= 46:
        rest_on_mat(A, 'Body_A', only_if_below=True)


def anchor(f=0):
    """Contact point under A's left armpit, in A's moving frame.

    From the vertical on, it slides up past A's head and back in depth, so B's shoulders clear A's
    face on the way down (Astra V4: "get Blue's shoulders completely past Red's head").
    """
    past = min(1.0, max(0.0, (f - 40) / 9))
    depth = min(1.0, max(0.0, (f - 36) / 13))
    return (bone_world(A, 'spine_03') + axis(A, 'fwd') * 0.26 * (1 - past) + axis(A, 'left') * 0.16
            + axis(A, 'up') * (-0.06 + 0.55 * past) + Vector((0, 0.22 * depth, 0)))


def pose_B(f, torso, knees, landing):
    reset(B)
    on_mat = torso <= 100
    fold = torso if on_mat else max(15.0 if torso < 250 else 0.0, 90 - (torso - 100) * 1.1)
    fold += 16 * pulse(f, 61, 5) + (14 if f >= 70 else 0)  # abdomen crunches after the bump
    flip = 0.0 if on_mat else -(torso - fold)
    place(B, 0.0, 0.0, 0.0)
    relax_arms(B)
    for bone, share in (('spine_01', .55), ('spine_02', .25), ('spine_03', .2)):
        bend(B, bone, fold * share)
    bend(B, 'neck_01', 12 + 30 * min(1.0, max(0.0, (f - 46) / 6)))  # chin tucks before the bump
    flying = 36 <= f < 56
    for s, extra, peak in (('l', 0, 59), ('r', 9, 60)):  # asymmetry so the legs have weight
        trail = (10 + extra * 1.5) if flying else 0  # boots trail the hips through the turn
        kick = 38 * pulse(f, peak, 3)  # knees buckle up off the mat on impact
        sell = 45 if (s == 'r' and f >= 76) else 0  # draws one knee toward his chest
        bend(B, 'thigh_' + s, -(knees * 0.5 + extra) + trail - kick - sell)
        bend(B, 'calf_' + s, knees + extra + kick * 0.8 + sell)
    if f >= 56:  # arms slap the mat, flung out past his head
        out = min(1.0, (f - 55) / 2)
        for s, side in (('l', 1), ('r', -1)):
            aim(B, 'upperarm_' + s, fwd=0.1, up=0.5 * out - 1 * (1 - out), left=0.9 * side)
    head = anchor(f)
    if f >= RELEASE:
        t = min(1.0, (f - RELEASE) / (56 - RELEASE))
        head = head.lerp(landing, t)
    if on_mat:
        posing.slide_bone_x_to(B, 'Head', head)
    else:
        place_by_bone(B, 'Head', head, flip)
        for bone, share in (('spine_01', .55), ('spine_02', .25), ('spine_03', .2)):
            bend(B, bone, fold * share)
        posing.move_bone_to(B, 'Head', head)
    if f >= 56:
        rest_on_mat(B, 'Body_B', 0.05 * pulse(f, 59, 3) + 0.02 * pulse(f, 66, 3))
    elif on_mat:
        plant(B)


# Where B's head ends up: just past A's head, at the mat.
pose_A(59, -90, 8)
landing = bone_world(A, 'Head') + Vector((-0.45, 0.22, 0))  # past his head, offset in depth
landing.z = 0.24

posing.measure_rest(A)
frames = sorted({r[0] for r in TABLE} | {g[0] for g in GRIPS} | set(SWEEP) | set(REACT))
done = set()
recording = os.environ.get('SUPLEX_RECORD')
spec_keys = []
for f in frames:
    if out_frame(f) in done:
        continue
    done.add(out_frame(f))
    a_torso, b_torso, a_knees, b_knees = lerp_table(TABLE, f)
    fl, wa, dr = lerp_table(GRIPS, f)
    posing.RECORD = [] if recording else None
    pose_A(f, a_torso, a_knees)
    ops_a = posing.RECORD
    facelock.influence, waist.influence = fl, wa
    key(A, out_frame(f), (facelock, waist))
    posing.RECORD = [] if recording else None
    pose_B(f, b_torso, b_knees, landing)
    ops_b = posing.RECORD
    drape.influence = dr
    key(B, out_frame(f), (drape,))
    if recording:
        spec_keys.append({'sheet': f, 'frame': out_frame(f),
                          'grips': {'facelock': round(fl, 7), 'waist': round(wa, 7), 'drape': round(dr, 7)},
                          'A': [op for _, op in ops_a], 'B': [op for _, op in ops_b]})
posing.RECORD = None

print('MOVE SnapSuplex', len(done), 'keys over', out_frame(96), 'frames at 30fps')
if recording:
    import json
    spec = {
        'move': 'snap_suplex',
        'sheet': 'docs/moves/snap_suplex.md',
        'rules': 'moves/snap_suplex.rules.json',
        'actions': {'A': 'SnapSuplex_A', 'B': 'SnapSuplex_B'},
        'setup': {
            'stance': {'A': -0.3, 'B': 0.3},
            'targets': [
                {'id': 'B_chest_grip', 'on': 'B', 'bone': 'spine_03', 'offset': [0.16, 0.05, 0.0]},
                {'id': 'B_waistband', 'on': 'B', 'bone': 'pelvis', 'offset': [0.0, 0.05, 0.17]},
                {'id': 'A_upper_back', 'on': 'A', 'bone': 'spine_03', 'offset': [-0.15, 0.08, -0.12]},
            ],
            'grips': [
                {'id': 'facelock', 'actor': 'A', 'bone': 'lowerarm_l', 'target': 'B_chest_grip', 'chain': 2,
                 'elbow': [0.3, 0.6, 0.5]},
                {'id': 'waist', 'actor': 'A', 'bone': 'lowerarm_r', 'target': 'B_waistband', 'chain': 2,
                 'elbow': [-0.2, 0.0, -0.8]},
                {'id': 'drape', 'actor': 'B', 'bone': 'lowerarm_l', 'target': 'A_upper_back', 'chain': 2},
            ],
        },
        'keys': spec_keys,
    }
    with open(recording, 'w') as fh:
        json.dump(spec, fh, indent=1)
    print('RECORDED', len(spec_keys), 'keys to', recording)
bpy.ops.wm.save_mainfile()
