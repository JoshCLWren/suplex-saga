"""The strike family: A strikes with an arm, leg or head and B recoils.
Turns a strike sheet (moves/<move>.sheet.json) into a move spec (moves/<move>.json).

blender -b <copy of wrestlers.blend> -P tools/blender/families/strike.py -- moves/quick_jabs.sheet.json

The sheet's `columns` name the table's columns. Every strike has: sheet frame, A torso (+ toward B), A hips and
A chest (turns about the vertical, + brings A's right side forward), A knee lead, A knee rear, B torso (+ toward A),
B head (+ chin up), B knee lead, B knee rear, B step (B's rear foot back, cm). The striking arm comes either as
angles (A shoulder: 0 hanging, 90 ahead; A elbow: flexion), the jab, or as a hand path (hand fwd, hand up, hand near:
cm from A's sternum in his own frame, near = towards the camera), placed by a two-bone arm solver with the elbow
pointing along `elbow_pole`. `lead` names each man's forward foot, `strike_arm` A's striking arm, `hand_shape` fist or
open. The camera sees A's right and B's left. B stands where A's hand meets his `target` (or chin) at the impact
frame.

For non-arm strikes set strike_part to head or leg and give b_pelvis_cm (distance from start_x).
Both arms guard unless A shoulder l/r and A elbow l/r are supplied. A head is chin-up degrees.
For strike_leg (l/r), supply A thigh (forward from down), A knee (flexion), A boot (toes
up from level), optionally A sweep (azimuth towards the left), or author channels.keys.A.legs
directly. Root turns and grips use the usual per-key channels. B travel (cm back), B pitch
(degrees back, included in B torso) and B lift (cm above mat) allow a step and knockdown.

Optional channels (a sheet without them builds exactly as before):
- `A lean`: lateral spine bend, + lowers A's striking-side shoulder.
- `A rear heel up` (cm) and `A rear heel out` (deg, + swings the heel outward so the toes turn in towards B): with
  feet placed from the sheet, the rear foot pivots on its planted ball instead of keeping a level sole. A straight
  leg limits the heel: the build prints `HEEL SHORT` when it cannot reach (drop the pelvis).
- `pole fwd`, `pole up`, `pole near`: the elbow pole per row (hand path), replacing the sheet's fixed `elbow_pole`.
- `B chest` (deg, + turns B's chest away from the camera, towards his right): turns before the head, which follows it.
- `B chin hand` (0..1): B's camera-side palm comes up to cup his own chin (a blend from where his arm hangs).
- `hand_shape: elbow`: the striking surface is the point of the elbow (an elbow smash).
"""

import json
import math
import os
import sys

import bpy
from mathutils import Quaternion, Vector

FAMILIES = os.path.dirname(os.path.abspath(__file__))
HERE = os.path.dirname(FAMILIES)
sys.path.insert(0, HERE)
sys.path.insert(0, FAMILIES)
import common  # noqa: E402
from common import frame_vec, two_bone  # noqa: E402
import posing  # noqa: E402
from posing import (aim, bend, bone_world, clear_constraints, fist, key, new_action, place, plant,  # noqa: E402
                    relax_arms, reset, rest_on_mat, wrestler)

SHEET = json.load(open(os.path.join(HERE, sys.argv[sys.argv.index('--') + 1])))
TABLE = [tuple(r) for r in SHEET['table']]
TIME = [tuple(t) for t in SHEET['timing']]
IMPACT = SHEET['phases']['impact']
LEAD = SHEET['lead']
COLS = SHEET['columns'][1:]
PART = SHEET.get('strike_part', 'arm')
if PART not in ('arm', 'leg', 'head'):
    raise ValueError('strike_part must be arm, leg or head')
KICK = SHEET['strike_leg'] if PART == 'leg' else None
STRIKE = KICK or SHEET.get('strike_arm', LEAD['A'])
PATH = PART == 'arm' and 'hand fwd' in COLS
FEET = 'A lead foot fwd' in COLS  # A's feet and pelvis placed from the sheet: he can walk
SHAPE = SHEET.get('hand_shape', 'fist')
B_HANDS = SHEET.get('b_hands', 'guard')  # guard: fists at the chest; low: open hands at the lower chest; tight: fists
# against his own upper chest, for blows thrown from close range
B_FLING = [tuple(r) for r in SHEET.get('b_fling', [[0, 0], [1, 0]])]  # 0..1 by sheet frame: B's arms flung open
B_REAR_AIR = SHEET.get('b_rear_air')  # sheet frames when B's rear foot is off the mat
SPLIT = SHEET.get('stance_split_cm', 45) / 100
DRAW_BACK = [tuple(r) for r in SHEET.get('lead_draw_back', [[0, 0], [1, 0]])]
LEAN_SIGN = {'r': 1, 'l': -1}  # checked in Blender: + bend about fwd lowers that shoulder
ELBOW_POINT = 0.04  # metres past the elbow joint to the bony point that lands an elbow smash
LEG = 0.9  # hip to floor, metres: turns foot travel into a thigh angle
AX = SHEET.get('start_x', -0.3)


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


def sternum(ob):
    """The top of the breastbone."""
    return bone_world(ob, 'neck_01') + posing.axis(ob, 'fwd') * 0.07 - Vector((0, 0, 0.03))


def reach(ob, side, target, pole):
    """Two-bone arm: put the wrist on world point `target`, the elbow bending towards world direction `pole`."""
    two_bone(ob, 'upperarm_' + side, 'lowerarm_' + side, 'hand_' + side, target, pole)


BALL_FROM_ANKLE = {}  # rest offset, per side: (ahead, up) metres from the ankle to the ball of the foot
TOE_DIR = {}  # each toe bone's direction at rest, world
LANE = {}  # each foot's distance across the ring from the man's centre line, at rest


HEEL_BEHIND_ANKLE = 0.06  # metres from the ankle back to the heel: with the ball, the lever the heel rises on


def step_foot(ob, side, fwd_cm, up_cm, heel_cm=0.0, heel_out=0.0):
    """Put the ball of the foot at `fwd_cm` along the ring from A's starting pelvis point and `up_cm` above the mat,
    in its own lane: the leg is solved with the knee pointing along the foot. The sole is level unless the heel rises
    `heel_cm` off the mat or swings `heel_out` degrees outward about its planted ball."""
    ahead, rise = BALL_FROM_ANKLE[side]
    fwd = posing.axis(ob, 'fwd')
    ball = Vector((AX + fwd_cm / 100, LANE[side], posing.REST_BALL_Z + up_cm / 100))
    ankle = ball - fwd * ahead + Vector((0, 0, rise))
    knee = fwd
    if heel_cm or heel_out:
        lever = ahead + HEEL_BEHIND_ANKLE
        pitch = math.asin(max(-0.95, min(0.95, heel_cm / 100 / lever)))
        outward = 1 if (LANE[side] - LANE[other(side)]) > 0 else -1  # +y or -y: away from the other foot
        out = math.radians(heel_out) * -outward * (1 if posing.axis(ob, 'fwd').x > 0 else -1)
        rel = (ankle - ball)
        rel = Quaternion(posing.axis(ob, 'left'), pitch) @ rel  # the heel comes up, the ankle with it
        rel = Quaternion(Vector((0, 0, 1)), out) @ rel
        ankle = ball + rel
        knee = Quaternion(Vector((0, 0, 1)), out) @ fwd
    two_bone(ob, 'thigh_' + side, 'calf_' + side, 'foot_' + side, ankle, knee)
    if heel_cm or heel_out:  # the toes stay flat on the mat, turned with the foot
        aim(ob, 'foot_' + side, **frame_vec(ob, (ball - bone_world(ob, 'foot_' + side)).normalized()))
        aim(ob, 'ball_' + side, **frame_vec(ob, Quaternion(Vector((0, 0, 1)), out) @ TOE_DIR[side]))
        short = (bone_world(ob, 'foot_' + side) - ankle).length
        if heel_cm and short > 0.01:
            print(f'HEEL SHORT {ob.name} {side}: the ankle is {short * 100:.1f} cm from its spot (the leg is straight)')
        return
    aim(ob, 'foot_' + side, **frame_vec(ob, (ball - bone_world(ob, 'foot_' + side)).normalized()))


def measure_feet(ob):
    reset(ob)
    place(ob, AX, 0, 0)
    fwd = posing.axis(ob, 'fwd')
    for side in ('l', 'r'):
        ankle, ball = bone_world(ob, 'foot_' + side), bone_world(ob, 'ball_' + side)
        BALL_FROM_ANKLE[side] = ((ball - ankle).dot(fwd), ankle.z - ball.z)
        LANE[side] = ball.y
        TOE_DIR[side] = (ob.matrix_world @ ob.pose.bones['ball_' + side].tail - ball).normalized()


def hand_target(ob, r):
    near = -posing.axis(ob, 'left')  # A faces +X: his right side, towards the camera
    return (sternum(ob) + posing.axis(ob, 'fwd') * r['hand fwd'] / 100 + posing.axis(ob, 'up') * r['hand up'] / 100
            + near * r['hand near'] / 100)


def kick(ob, side, r):
    """Aim the leg in a vertical plane that can sweep across the receiver."""
    sweep = math.radians(r.get('A sweep', 0))

    def direction(deg):
        angle = math.radians(deg)
        return [math.sin(angle) * math.cos(sweep), -math.cos(angle), math.sin(angle) * math.sin(sweep)]

    ahead, rise = BALL_FROM_ANKLE[side]
    sole = 90 - math.degrees(math.atan2(rise, ahead))
    posing.leg_support(ob, {side: {'thigh': direction(r['A thigh']),
                                   'calf': direction(r['A thigh'] - r['A knee']),
                                   'foot': direction(sole + r['A boot'])}})


def pose_A(row, lift, max_x=None):
    r = dict(zip(COLS, row[1:]))
    torso, hips, chest = r['A torso'], r['A hips'], r['A chest']
    lead = LEAD['A']
    reset(A)
    if FEET:
        place(A, AX + r['A pelvis fwd'] / 100, -r['A pelvis drop'] / 100, 0)
        relax_arms(A)
        step_foot(A, lead, r['A lead foot fwd'], r['A lead foot up'])
        step_foot(A, other(lead), r['A rear foot fwd'], r['A rear foot up'], r.get('A rear heel up', 0.0),
                  r.get('A rear heel out', 0.0))
    else:
        place(A, AX, 0, 0)
        relax_arms(A)
        legs(A, lead, r['A knee lead'], r['A knee rear'], SPLIT / 2, SPLIT / 2)
    bend(A, 'spine_01', hips, about='up')  # + about 'up' brings A's right side forward
    bend(A, 'spine_03', chest - hips, about='up')
    bend(A, 'spine_01', torso * 0.5)
    bend(A, 'spine_02', torso * 0.5)
    if 'A lean' in r:  # + lowers the striking-side shoulder
        side_sign = LEAN_SIGN[STRIKE]
        bend(A, 'spine_02', side_sign * r['A lean'] * 0.5, about='fwd')
        bend(A, 'spine_03', side_sign * r['A lean'] * 0.5, about='fwd')
    bend(A, 'neck_01', -chest * 0.8, about='up')  # eyes stay on B
    bend(A, 'neck_01', -r.get('A head', torso * 0.4))
    if PART != 'arm':
        for side in ('l', 'r'):
            if 'A shoulder ' + side in r:
                arm(A, side, r['A shoulder ' + side] - torso, r['A elbow ' + side], across=-0.22)
            else:
                guard(A, side)
    elif PATH:
        pole = Vector((r['pole fwd'], r['pole up'], r['pole near']) if 'pole fwd' in r
                      else SHEET.get('elbow_pole', [0, -1, 0]))
        near = -posing.axis(A, 'left')
        target = hand_target(A, r)
        if max_x is not None and target.x > max_x:  # slide across B's chest, never into it
            target.x = max_x
        reach(A, STRIKE, target, (posing.axis(A, 'fwd') * pole[0] + posing.axis(A, 'up') * pole[1]
                                  + near * pole[2]).normalized())
    else:
        shoulder, elbow = r['A shoulder'], r['A elbow']
        extend = max(0.0, (shoulder - 22) / (84 - 22))
        arm(A, STRIKE, shoulder + lift * extend, elbow)
    if PART == 'arm':
        guard(A, other(STRIKE))
    if SHAPE == 'open':
        fist(A, other(STRIKE))
    else:
        fist(A, 'l')
        fist(A, 'r')
    if KICK and 'A thigh' in r:
        kick(A, KICK, r)
    if KICK and not FEET:
        plant(A, ('ball_' + other(KICK),))
    elif not FEET:  # with the feet placed from the sheet, the sheet is the floor
        plant(A, ('ball_' + lead,))
        settle_rear(A, other(lead))
        rest_on_mat(A, 'Body_A', only_if_below=True)


def pose_B(f, row, bx):
    r = dict(zip(COLS, row[1:]))
    torso, head, k_lead, k_rear, step = r['B torso'], r['B head'], r['B knee lead'], r['B knee rear'], r['B step']
    lead = LEAD['B']
    reset(B)
    back = step / 100
    draw = common.lerp_table(DRAW_BACK, f)[0] / 100
    place(B, bx + back / 2, 0, 0)  # B faces -X: his weight goes back (+X) with the step
    if 'B travel' in r:
        posing.shift(B, r['B travel'] / 100, 0, 0)
    pitch = r.get('B pitch', 0)
    torso += pitch
    relax_arms(B)
    legs(B, lead, k_lead, k_rear, SPLIT / 2 - back / 2 - draw, SPLIT / 2 + back / 2)
    bend(B, 'spine_01', torso * 0.5)
    bend(B, 'spine_02', torso * 0.5)
    if 'B chest' in r:  # away from the camera: towards B's right; the head turns on top of it
        bend(B, 'spine_03', -r['B chest'], about='up')
    bend(B, 'neck_01', -head)
    if 'B head turn' in r:  # away from the camera: towards B's right
        bend(B, 'neck_01', -r['B head turn'], about='up')
    if B_HANDS == 'low':  # hands at the lower chest, flung open by the blow, then back
        fling = common.lerp_table(B_FLING, f)[0]
        for side in ('l', 'r'):
            aim(B, 'upperarm_' + side, fwd=0.15 - 0.3 * fling, up=-0.95 + 0.6 * fling,
                left=-(0.15 + 0.8 * fling) * inward(side))
            aim(B, 'lowerarm_' + side, fwd=0.7 - 0.4 * fling, up=0.05 + 0.3 * fling,
                left=(0.4 - 0.9 * fling) * inward(side))
    elif B_HANDS == 'tight':  # fists against his own upper chest (close range), flung open by the blow
        fling = common.lerp_table(B_FLING, f)[0]
        for side in ('l', 'r'):
            aim(B, 'upperarm_' + side, fwd=0.02 - 0.2 * fling, up=-1.0 + 0.5 * fling,
                left=-(0.12 + 0.8 * fling) * inward(side))
            aim(B, 'lowerarm_' + side, fwd=0.3 + 0.2 * fling, up=0.95 - 0.8 * fling,
                left=(0.4 - 0.9 * fling) * inward(side))
    else:  # hands at upper-chest height, lagging as he recoils
        for side in ('l', 'r'):
            aim(B, 'upperarm_' + side, fwd=0.12, up=-0.95, left=-0.2 * inward(side))
            aim(B, 'lowerarm_' + side, fwd=0.45, up=0.75 - 0.03 * max(0.0, -torso), left=0.45 * inward(side))
    fist(B, 'l', 0.6)
    fist(B, 'r', 0.6)
    if r.get('B chin hand', 0) > 0:  # his camera-side (left) palm comes up to cup his own chin
        side = 'l'
        here = bone_world(B, 'hand_' + side)
        cup = chin(B) - posing.axis(B, 'fwd') * 0.03 - Vector((0, 0, 0.06))
        reach(B, side, here.lerp(cup, min(1.0, r['B chin hand'])),
              (posing.axis(B, 'left') * 0.6 - posing.axis(B, 'up')).normalized())
    if pitch:
        for side in ('l', 'r'):
            bend(B, 'thigh_' + side, -r.get('B thigh ' + side, 0))
        posing.root_pose(B, {'pitch': pitch})
        rest_on_mat(B, 'Body_B', lift=r['B lift'] / 100)
        return
    airborne_rear = B_REAR_AIR is not None and B_REAR_AIR[0] <= f <= B_REAR_AIR[1]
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
measure_feet(A)

def hand_point(ob, side):
    """The striking surface: knuckles for a fist, the edge of the fingers for an open hand (a chop)."""
    if SHAPE == 'open':
        return bone_world(ob, 'middle_02_' + side)
    if SHAPE == 'forearm':  # the middle of the forearm
        return (bone_world(ob, 'lowerarm_' + side) + bone_world(ob, 'hand_' + side)) / 2
    if SHAPE == 'elbow':  # the point of the elbow: just past the joint, along the upper arm
        joint = bone_world(ob, 'lowerarm_' + side)
        return joint + (joint - bone_world(ob, 'upperarm_' + side)).normalized() * ELBOW_POINT
    return knuckles(ob, side)


def target_point(ob):
    t = SHEET['target']
    off = t['offset']
    return (bone_world(ob, t['bone']) + posing.axis(ob, 'fwd') * off[0] / 100 + posing.axis(ob, 'up') * off[1] / 100
            + posing.axis(ob, 'left') * off[2] / 100)  # B faces -X: his left is towards the camera


impact = row_at(IMPACT)
pose_B(IMPACT, impact, 0.0)
lift = 0.0
if PART != 'arm':
    bx = AX + SHEET['b_pelvis_cm'] / 100
elif PATH:  # the hand path is Astra's; B stands where the hand meets his target
    c0 = target_point(B)
    pose_A(impact, lift)
    h = hand_point(A, STRIKE)
    print(f'FIT hand misses the target by {(h.z - c0.z) * 100:.1f} cm up, {(h.y - c0.y) * 100:.1f} cm deep')
    bx = h.x - c0.x + 0.01
    wrist_at_impact = hand_target(A, dict(zip(COLS, impact[1:]))).x
    pose_B(IMPACT, impact, bx)
    target_at_impact = target_point(B).x
else:  # the jab: lift the arm so the knuckles reach chin height, then stand B where they meet his chin
    c0 = chin(B)
    for _ in range(4):
        pose_A(impact, lift)
        k = knuckles(A, STRIKE)
        arm_len = (k - bone_world(A, 'upperarm_' + STRIKE)).length
        lift += math.degrees(math.asin(max(-0.5, min(0.5, (c0.z - k.z) / max(arm_len, 0.3)))))
    pose_A(impact, lift)
    bx = knuckles(A, STRIKE).x - c0.x + 0.01  # the face yields 1 cm under the fist
print(f'FIT lift {lift:.1f} deg, B stands at {bx:.3f} m')
if PART == 'arm' and FEET and 'b_pelvis_cm' in SHEET:  # the sheet places B itself; the fit only reports how far off the blow is
    fit = bx
    bx = AX + SHEET['b_pelvis_cm'] / 100
    pose_B(IMPACT, impact, bx)
    pose_A(impact, lift)
    t = target_point(B) - sternum(A)
    print(f"SHEET SPACING B stands at {bx:.3f} m ({(bx - fit) * 100:+.1f} cm from the fit); the target is fwd "
          f"{t.dot(posing.axis(A, 'fwd')) * 100:.1f} up {t.z * 100:.1f} near {-t.dot(posing.axis(A, 'left')) * 100:.1f} "
          f"cm from A's sternum at the impact frame")
    if PATH:
        wrist_at_impact = hand_target(A, dict(zip(COLS, impact[1:]))).x
        target_at_impact = target_point(B).x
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
    ops_b = common.record(pose_B, f, row, bx)
    key(B, out, ())
    max_x = wrist_at_impact + target_point(B).x - target_at_impact if PATH and f > IMPACT else None
    ops_a = common.record(pose_A, row, lift, max_x)
    key(A, out, ())
    keys.append({'sheet': f, 'frame': out, 'grips': {}, 'order': ['B', 'A'], 'A': ops_a, 'B': ops_b})

print('MOVE', SHEET['move'], len(done), 'keys over', common.out_frame(TIME, TABLE[-1][0]), 'frames at 30fps')
common.write_spec(HERE, SHEET, 'strike', SETUP, keys)
bpy.ops.wm.save_mainfile()
