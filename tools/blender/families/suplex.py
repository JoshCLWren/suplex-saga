"""The suplex family: turns a suplex sheet (moves/<move>.sheet.json: Astra's keyframe table, grip schedule,
timing and five phase moments) into a move spec of pose steps (moves/<move>.json).

blender -b tools/blender/wrestlers.blend -P tools/blender/families/suplex.py -- moves/snap_suplex.sheet.json

Torso angle = pelvis-to-shoulder tilt from upright. A: + bends forward, - falls back. B: 0..270 turns over.
B's head rides a contact point under A's left armpit until the grips let go, so both men turn around the moving
contact near their shoulders. Phases (sheet frames): b_air, B leaves the mat; a_falls, A starts falling back;
release, the grips let go and B's head flies past A's to the landing; touchdown; impact. Everything else is timed
from these (the selling after impact, the chin tuck before release).
"""

import json
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)
import posing  # noqa: E402
from posing import (aim, axis, bend, bone_world, clear_constraints, grip_point, key, new_action, place,  # noqa: E402
                    place_by_bone, plant, relax_arms, reset, rest_on_mat, surface_target, wrestler)  # noqa: F401

SHEET = json.load(open(os.path.join(HERE, sys.argv[sys.argv.index('--') + 1])))
TABLE = [tuple(r) for r in SHEET['table']]
GRIPS = [tuple(g) for g in SHEET['grips']]
TIME = [tuple(t) for t in SHEET['timing']]
SWEEP = {int(k): v for k, v in SHEET.get('sweep', {}).items()}
P = SHEET['phases']
B_AIR, A_FALLS, RELEASE, TOUCH, IMPACT = P['b_air'], P['a_falls'], P['release'], P['touchdown'], P['impact']
AX = 0.0
# Where the grips hold, measured in a neutral standing pose: offsets are (fwd, up, left) metres from a bone of the man
# being held, in his frame. A move's sheet may override any of this under "setup".
DEFAULT_SETUP = {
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
}
FLIGHT_FOLD = SHEET.get('flight_fold', 15.0)  # least hip fold while B is in the air
SELL_CRUNCH = SHEET.get('sell_crunch', 14)  # B curls his stomach after the bump (degrees)
SELL_KNEE = SHEET.get('sell_knee', 45)  # and draws his right knee up
FOOT_FOLLOW = SHEET.get('foot_follow', 0.5)  # A's foot bends back this share of the knee bend; 0.7 keeps it flat
REACT = [IMPACT + d for d in (-2, -1, 1, 2, 7, 11, 27)]  # extra keys for the impact and selling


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
new_action(A, SHEET['actions']['A'])
new_action(B, SHEET['actions']['B'])
# Grip targets sit on the skin, measured in a neutral standing pose: under B's upper chest (his chest faces the
# mat while he is folded, so "front" is his fwd), B's left hip, and A's upper back behind his right shoulder.
SETUP = {**DEFAULT_SETUP, **SHEET.get('setup', {})}
for ob in (A, B):
    reset(ob)
    place(ob, SETUP['stance'][ob.name[-1]], 0, 0)
_men = {'A': A, 'B': B}
_targets = {t['id']: surface_target(t['id'], _men[t['on']], t['bone'], tuple(t['offset'])) for t in SETUP['targets']}
_grips = {g['id']: grip_point(_men[g['actor']], g['bone'], _targets[g['target']], chain=g.get('chain', 2), name=g['id'],
                              elbow=tuple(g['elbow']) if g.get('elbow') else None) for g in SETUP['grips']}
facelock, waist, drape = _grips['facelock'], _grips['waist'], _grips['drape']


def pose_A(f, torso, knees):
    reset(A)
    curl = 0.0
    if f >= IMPACT:  # landed: stay flat on the mat and sit up by bending at the waist, not by tilting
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
        bend(A, 'foot_' + s, -knees * FOOT_FOLLOW)
    sweep = SWEEP.get(f, 0)
    if sweep:
        bend(A, 'thigh_r', sweep)
        bend(A, 'calf_r', sweep * 1.5)
    kick = 32 * pulse(f, IMPACT - 1, 3)  # legs kick up from the landing
    if kick:
        for s in ('l', 'r'):
            bend(A, 'thigh_' + s, -kick)
    if curl:
        for bone, share in (('spine_01', .5), ('spine_02', .3), ('spine_03', .2)):
            bend(A, bone, curl * share)
        bend(A, 'neck_01', curl * 0.4)  # head lifts as he curls up
    if f < A_FALLS:
        plant(A, ('ball_l',) if sweep else ('ball_l', 'ball_r'))
        rest_on_mat(A, 'Body_A', only_if_below=True)  # deep knee bends put the heels under the balls of the feet
    elif f >= TOUCH:
        rest_on_mat(A, 'Body_A')
    elif f >= RELEASE - 3:
        rest_on_mat(A, 'Body_A', only_if_below=True)


def anchor(f=0):
    """Contact point under A's left armpit, in A's moving frame.

    From the vertical on, it slides up past A's head and back in depth, so B's shoulders clear A's
    face on the way down (Astra V4: "get Blue's shoulders completely past Red's head").
    """
    past = min(1.0, max(0.0, (f - (RELEASE - 9)) / 9))
    depth = min(1.0, max(0.0, (f - B_AIR) / (RELEASE - B_AIR)))  # B moves out beside A's head as he goes up
    return (bone_world(A, 'spine_03') + axis(A, 'fwd') * 0.26 * (1 - past) + axis(A, 'left') * 0.16
            + axis(A, 'up') * (-0.06 + 0.55 * past) + Vector((0, 0.22 * depth, 0)))


def pose_B(f, torso, knees, landing):
    reset(B)
    on_mat = torso <= 100
    fold = torso if on_mat else max(FLIGHT_FOLD if torso < 250 else 0.0, 90 - (torso - 100) * 1.1)
    fold += 16 * pulse(f, IMPACT + 2, 5) + (SELL_CRUNCH if f >= IMPACT + 11 else 0)  # abdomen crunches after the bump
    flip = 0.0 if on_mat else -(torso - fold)
    place(B, 0.0, 0.0, 0.0)
    relax_arms(B)
    for bone, share in (('spine_01', .55), ('spine_02', .25), ('spine_03', .2)):
        bend(B, bone, fold * share)
    bend(B, 'neck_01', 12 + 30 * min(1.0, max(0.0, (f - (RELEASE - 3)) / 6)))  # chin tucks before the bump
    flying = B_AIR <= f < TOUCH
    for s, extra, peak in (('l', 0, IMPACT), ('r', 9, IMPACT + 1)):  # asymmetry so the legs have weight
        trail = (10 + extra * 1.5) if flying else 0  # boots trail the hips through the turn
        kick = 38 * pulse(f, peak, 3)  # knees buckle up off the mat on impact
        sell = SELL_KNEE if (s == 'r' and f >= IMPACT + 17) else 0  # draws one knee toward his chest
        bend(B, 'thigh_' + s, -(knees * 0.5 + extra) + trail - kick - sell)
        bend(B, 'calf_' + s, knees + extra + kick * 0.8 + sell)
    if f >= TOUCH:  # arms slap the mat, flung out past his head
        out = min(1.0, (f - (TOUCH - 1)) / 2)
        for s, side in (('l', 1), ('r', -1)):
            aim(B, 'upperarm_' + s, fwd=0.1, up=0.5 * out - 1 * (1 - out), left=0.9 * side)
    head = anchor(f)
    if f >= RELEASE:
        t = min(1.0, (f - RELEASE) / (TOUCH - RELEASE))
        head = head.lerp(landing, t)
    if on_mat:
        posing.slide_bone_x_to(B, 'Head', head)
    else:
        place_by_bone(B, 'Head', head, flip)
        for bone, share in (('spine_01', .55), ('spine_02', .25), ('spine_03', .2)):
            bend(B, bone, fold * share)
        posing.move_bone_to(B, 'Head', head)
    if f >= TOUCH:
        rest_on_mat(B, 'Body_B', 0.05 * pulse(f, IMPACT, 3) + 0.02 * pulse(f, IMPACT + 7, 3))
    elif on_mat:
        plant(B)
        rest_on_mat(B, 'Body_B', only_if_below=True)


# Where B's head ends up: just past A's head, at the mat.
pose_A(IMPACT, -90, 8)
landing = bone_world(A, 'Head') + Vector((-0.45, 0.22, 0))  # past his head, offset in depth
landing.z = 0.24

posing.measure_rest(A)
frames = sorted({r[0] for r in TABLE} | {g[0] for g in GRIPS} | set(SWEEP) | set(REACT))
done = set()
recording = os.path.join(HERE, 'moves', SHEET['move'] + '.json')
spec_keys = []
for f in frames:
    if out_frame(f) in done:
        continue
    done.add(out_frame(f))
    a_torso, b_torso, a_knees, b_knees = lerp_table(TABLE, f)
    fl, wa, dr = lerp_table(GRIPS, f)
    # grips first: placing a man on the mat measures his body with this key's arms, not the last key's
    facelock.influence, waist.influence, drape.influence = fl, wa, dr
    posing.RECORD = [] if recording else None
    pose_A(f, a_torso, a_knees)
    ops_a = posing.RECORD
    key(A, out_frame(f), (facelock, waist))
    posing.RECORD = [] if recording else None
    pose_B(f, b_torso, b_knees, landing)
    ops_b = posing.RECORD
    key(B, out_frame(f), (drape,))
    if recording:
        spec_keys.append({'sheet': f, 'frame': out_frame(f),
                          'grips': {'facelock': round(fl, 7), 'waist': round(wa, 7), 'drape': round(dr, 7)},
                          'A': [op for _, op in ops_a], 'B': [op for _, op in ops_b]})
posing.RECORD = None

print('MOVE', SHEET['move'], len(done), 'keys over', out_frame(TABLE[-1][0]), 'frames at 30fps')
if recording:
    import json
    spec = {
        'move': SHEET['move'],
        'family': 'suplex',
        'sheet': SHEET['sheet'],
        'rules': SHEET.get('rules'),
        'actions': SHEET['actions'],
        'setup': SETUP,
        'keys': spec_keys,
    }
    with open(recording, 'w') as fh:
        json.dump(spec, fh, indent=1)
    print('RECORDED', len(spec_keys), 'keys to', recording)
bpy.ops.wm.save_mainfile()
