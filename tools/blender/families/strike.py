"""The strike family: both men stand in a staggered stance; A throws a hand strike at B's head and B recoils.
Turns a strike sheet (moves/<move>.sheet.json) into a move spec (moves/<move>.json).

blender -b <copy of wrestlers.blend> -P tools/blender/families/strike.py -- moves/quick_jabs.sheet.json

Sheet table columns: sheet frame, A torso (+ toward B), A hips and A chest (turn, + brings the lead side
forward), A knees lead/rear, A shoulder (lead upper arm, 0 hanging, 90 straight ahead), A elbow (flexion),
A reach (cm, a check only), B torso (+ toward A), B head (+ chin up), B knees lead/rear, B step (rear foot back, cm).
`lead` names each man's lead side; the camera sees A's right and B's left. B stands where A's knuckles meet his chin
at the impact frame.
"""

import json
import math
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
from posing import (aim, bend, bone_world, clear_constraints, fist, key, new_action, place, plant,  # noqa: E402
                    relax_arms, reset, rest_on_mat, wrestler)

SHEET = json.load(open(os.path.join(HERE, sys.argv[sys.argv.index('--') + 1])))
TABLE = [tuple(r) for r in SHEET['table']]
TIME = [tuple(t) for t in SHEET['timing']]
IMPACT = SHEET['phases']['impact']
LEAD = SHEET['lead']
SPLIT = SHEET.get('stance_split_cm', 45) / 100
DRAW_BACK = [tuple(r) for r in SHEET.get('lead_draw_back', [[0, 0], [1, 0]])]
LEG = 0.9  # hip to floor, metres: turns foot travel into a thigh angle
AX = -0.3


def other(side):
    return 'l' if side == 'r' else 'r'


def inward(side):
    """The `left` sign that points a limb on this side towards the body's centre line."""
    return 1 if side == 'r' else -1


def arm(ob, side, shoulder, elbow, across=0.15):
    """Lead-arm geometry: shoulder 0 hangs, 90 points ahead; the forearm folds up by `elbow` degrees."""
    e, f = math.radians(shoulder), math.radians(shoulder + elbow)
    aim(ob, 'upperarm_' + side, fwd=math.sin(e), up=-math.cos(e), left=across * inward(side))
    aim(ob, 'lowerarm_' + side, fwd=math.sin(f), up=-math.cos(f), left=0.5 * across * inward(side))


def guard(ob, side):
    """Rear fist at the jaw."""
    aim(ob, 'upperarm_' + side, fwd=0.34, up=-0.94, left=-0.2 * inward(side))
    aim(ob, 'lowerarm_' + side, fwd=0.4, up=0.9, left=0.45 * inward(side))


def legs(ob, lead, k_lead, k_rear, lead_fwd, rear_back):
    """Staggered stance: the lead foot `lead_fwd` metres ahead of the hips, the rear foot `rear_back` behind."""
    for side, k, travel in ((lead, k_lead, lead_fwd), (other(lead), k_rear, -rear_back)):
        bend(ob, 'thigh_' + side, -math.degrees(math.asin(max(-0.9, min(0.9, travel / LEG)))) - k * 0.5)
        bend(ob, 'calf_' + side, k)
        bend(ob, 'foot_' + side, -k * 0.5)


REAR_BALL = {}  # where each man's rear ball of foot sits on the first frame; it stays there


def settle_rear(ob, side):
    """With the lead foot planted, put the rear ball of the foot back on its spot: the knee sets its height (the heel
    rises), the hip its distance along the ring."""
    fwd = posing.axis(ob, 'fwd')
    home = REAR_BALL.setdefault(ob.name, bone_world(ob, 'ball_' + side).copy())
    for _ in range(4):
        p = bone_world(ob, 'ball_' + side)
        gap = p.z - posing.REST_BALL_Z
        ahead = (p - home).dot(fwd)
        if abs(gap) < 0.003 and abs(ahead) < 0.003:
            return
        if abs(gap) >= 0.003:
            deg = max(-20.0, min(20.0, -math.degrees(gap / 0.45) * 1.2))
            bend(ob, 'calf_' + side, deg)
            bend(ob, 'foot_' + side, -deg * 0.5)
        if abs(ahead) >= 0.003:
            bend(ob, 'thigh_' + side, math.degrees(ahead / LEG))


def pose_A(row, lift):
    _f, torso, hips, chest, k_lead, k_rear, shoulder, elbow, _reach = row[:9]
    lead = LEAD['A']
    reset(A)
    place(A, AX, 0, 0)
    relax_arms(A)
    legs(A, lead, k_lead, k_rear, SPLIT / 2, SPLIT / 2)
    turn = 1 if lead == 'r' else -1  # + about 'up' brings the right side forward
    bend(A, 'spine_01', hips * turn, about='up')
    bend(A, 'spine_03', (chest - hips) * turn, about='up')
    bend(A, 'spine_01', torso * 0.5)
    bend(A, 'spine_02', torso * 0.5)
    bend(A, 'neck_01', -chest * turn * 0.8, about='up')  # eyes stay on B
    bend(A, 'neck_01', -torso * 0.4)
    extend = max(0.0, (shoulder - 22) / (84 - 22))
    arm(A, lead, shoulder + lift * extend, elbow)
    guard(A, other(lead))
    fist(A, 'l')
    fist(A, 'r')
    plant(A, ('ball_' + lead,))
    settle_rear(A, other(lead))
    rest_on_mat(A, 'Body_A', only_if_below=True)


def pose_B(f, row, bx):
    torso, head, k_lead, k_rear, step = row[9:14]
    lead = LEAD['B']
    reset(B)
    back = step / 100
    draw = common.lerp_table(DRAW_BACK, f)[0] / 100
    place(B, bx + back / 2, 0, 0)  # B faces -X: his weight goes back (+X) with the step
    relax_arms(B)
    legs(B, lead, k_lead, k_rear, SPLIT / 2 - back / 2 - draw, SPLIT / 2 + back / 2)
    bend(B, 'spine_01', torso * 0.5)
    bend(B, 'spine_02', torso * 0.5)
    bend(B, 'neck_01', -head)
    # hands at upper-chest height, lagging as he recoils
    for side in ('l', 'r'):
        aim(B, 'upperarm_' + side, fwd=0.12, up=-0.95, left=-0.2 * inward(side))
        aim(B, 'lowerarm_' + side, fwd=0.45, up=0.75 - 0.03 * max(0.0, -torso), left=0.45 * inward(side))
    fist(B, 'l', 0.6)
    fist(B, 'r', 0.6)
    airborne_rear = 23 <= f <= 31
    plant(B, ('ball_' + lead,) if airborne_rear else ('ball_l', 'ball_r'))
    rest_on_mat(B, 'Body_B', only_if_below=True)


def knuckles(ob, side):
    pb = ob.pose.bones['middle_01_' + side]
    return ob.matrix_world @ pb.tail


def chin(ob):
    head = bone_world(ob, 'Head')
    fwd = posing.axis(ob, 'fwd')
    return head + fwd * 0.12 + Vector((0, 0, 0.02))


def row_at(f):
    return (f, *common.lerp_table(TABLE, f))


A, B = wrestler('A'), wrestler('B')
for ob in (A, B):
    clear_constraints(ob)
new_action(A, SHEET['actions']['A'])
new_action(B, SHEET['actions']['B'])
posing.measure_rest(A)

# Fit the punch: lift the lead arm so the knuckles reach chin height, then stand B where they meet his chin.
impact = row_at(IMPACT)
pose_B(IMPACT, impact, 0.0)
c0 = chin(B)
lift = 0.0
for _ in range(4):
    pose_A(impact, lift)
    k = knuckles(A, LEAD['A'])
    reach = (k - bone_world(A, 'upperarm_' + LEAD['A'])).length
    lift += math.degrees(math.asin(max(-0.5, min(0.5, (c0.z - k.z) / max(reach, 0.3)))))
pose_A(impact, lift)
bx = knuckles(A, LEAD['A']).x - c0.x + 0.01  # the face yields 1 cm under the fist
print(f'FIT lift {lift:.1f} deg, B stands at {bx:.3f} m')
SETUP = {'stance': {'A': AX, 'B': bx}, 'targets': [], 'grips': [], 'lift_deg': round(lift, 3)}

EVERY = [1 + 2 * k for k in range(int(common.out_frame(TIME, TABLE[-1][0])) + 1)]
frames = sorted({r[0] for r in TABLE} | set(EVERY))
done, keys = set(), []
for f in frames:
    out = common.out_frame(TIME, f)
    if out in done:
        continue
    done.add(out)
    row = row_at(f)
    ops_a = common.record(pose_A, row, lift)
    key(A, out, ())
    ops_b = common.record(pose_B, f, row, bx)
    key(B, out, ())
    keys.append({'sheet': f, 'frame': out, 'grips': {}, 'A': ops_a, 'B': ops_b})

print('MOVE', SHEET['move'], len(done), 'keys over', common.out_frame(TIME, TABLE[-1][0]), 'frames at 30fps')
common.write_spec(HERE, SHEET, 'strike', SETUP, keys)
bpy.ops.wm.save_mainfile()
