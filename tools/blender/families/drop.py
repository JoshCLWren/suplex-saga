"""The drop family: B lies face up across the ring; A stands on B's far side, jumps and comes down on him. Turns a drop
sheet (moves/<move>.sheet.json) into a move spec (moves/<move>.json).

blender -b <copy of wrestlers.blend> -P tools/blender/families/drop.py -- moves/elbow_drop.sheet.json

B lies along the ring, head to the left (-x), face up. A faces +x on B's far side (+y), his right side to the
camera, and falls towards the camera. Columns, by name: A torso (+ forward; backward lean tips the whole man), A roll
(+ brings his right shoulder down: he tips towards the camera), A hip r/l (flexion), A knee r/l, A shoulder (right
upper arm out from the side, 0 hanging), A elbow (flexion), A pelvis (cm above the mat, used once he leaves the mat),
A foot r/l (a check), B torso (270 lying face up; less curls his shoulders up), B knee r/l, B heel r/l (cm).
Phases: takeoff (A's last toe contact), impact (the elbow lands), standing_again. A's flight is fitted so the point
of his right elbow lands on B's breastbone at the impact frame.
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
from posing import (aim, bend, bone_world, clear_constraints, fist, key, move_bone_to, new_action, place,  # noqa: E402
                    plant, relax_arms, reset, rest_on_mat, roll, shift, turn, wrestler)

SHEET = json.load(open(os.path.join(HERE, sys.argv[sys.argv.index('--') + 1])))
COLS = SHEET['columns'][1:]
TABLE = [tuple(r) for r in SHEET['table']]
TIME = [tuple(t) for t in SHEET['timing']]
P = SHEET['phases']
TAKEOFF, IMPACT, STANDING = P['takeoff'], P['impact'], P['standing_again']
BX = 0.25  # B's pelvis along the ring
BESIDE = SHEET.get('a_start_beside_cm', 55) / 100  # A's lane behind B's


def row_at(f):
    return dict(zip(COLS, common.lerp_table(TABLE, f)))


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def pose_B(r):
    reset(B)
    place(B, 0, 0, 90)  # on his back, head towards +x ...
    turn(B, 180)        # ... then turned end for end: head to the left
    relax_arms(B)
    curl = 270 - r['B torso']  # + lifts his shoulders off the mat
    bend(B, 'spine_01', curl * 0.45)
    bend(B, 'spine_02', curl * 0.35)
    bend(B, 'spine_03', curl * 0.2)
    bend(B, 'neck_01', 5 + curl * 0.6)  # chin towards his chest
    for s in ('r', 'l'):
        heel = math.degrees(math.asin(max(0.0, min(0.9, r['B heel ' + s] / 90))))
        bend(B, 'thigh_' + s, -(r['B knee ' + s] * 0.5 + heel))
        bend(B, 'calf_' + s, r['B knee ' + s])
    up = min(1.0, curl / 20)  # forearms come up off the mat as he curls
    for s, side in (('l', 1), ('r', -1)):
        if s == 'l':  # keep the far arm tucked across his waist, clear of the landing hip
            aim(B, 'upperarm_l', fwd=0.25, up=-1, left=-0.08)
            aim(B, 'lowerarm_l', fwd=0.8, up=-0.55, left=-0.85)
            continue
        aim(B, 'upperarm_' + s, fwd=0.05 + 0.3 * up, up=-1, left=0.12 * side)
        aim(B, 'lowerarm_' + s, fwd=0.2 + 0.8 * up, up=-1 + 0.9 * up, left=0.1 * side - 0.3 * up * side)
    here = bone_world(B, 'pelvis')
    shift(B, round(BX - here.x, 7), round(-here.y, 7), round(0.2 - here.z, 7))  # absolute: B's spot on the mat
    rest_on_mat(B, 'Body_B')


def body_dirs(ob):
    fwd, up, left = (posing.axis(ob, k) for k in ('fwd', 'up', 'left'))
    return fwd, up, left


FEET_HOME = {}  # where each ball of foot stands, on the frames he is on his feet: start and finish


def feet_home(stand, finish):
    key_ = 'finish' if finish else 'start'
    if key_ not in FEET_HOME:
        FEET_HOME[key_] = {s: Vector((stand.x + (0.06 if s == 'r' else -0.06), stand.y + off, posing.REST_BALL_Z))
                           for s, off in (('r', -0.13), ('l', 0.13))}
    return FEET_HOME[key_]


def pose_A(f, r, travel, target=None, prop=0.0):
    """`prop`: degrees less backward lean, so the landing elbow holds his shoulders up off B."""
    reset(A)
    torso = r['A torso'] + prop
    airborne = TAKEOFF < f < STANDING
    stand = Vector((START.x + travel.x, START.y + travel.y, 0))
    if airborne:  # in the air and on the mat the whole man tips: back, and over onto his right side
        place(A, 0, 0, min(0.0, torso))
        roll(A, r['A roll'])
    else:  # on his feet the lean comes from his spine, so his feet stay put
        place(A, 0, 0, 0)
        bend(A, 'spine_01', r['A roll'] * 0.5, about='fwd')
        bend(A, 'spine_02', r['A roll'] * 0.5, about='fwd')
    relax_arms(A)
    if torso > 0:
        bend(A, 'spine_01', torso * 0.5)
        bend(A, 'spine_02', torso * 0.5)
    bend(A, 'neck_01', -min(0.0, torso) * 0.4 + 10)  # eyes stay on B's chest
    if airborne:
        for s in ('r', 'l'):
            bend(A, 'thigh_' + s, -r['A hip ' + s])
            bend(A, 'calf_' + s, r['A knee ' + s])
            bend(A, 'foot_' + s, -r['A knee ' + s] * 0.3)
        move_bone_to(A, 'pelvis', Vector((stand.x, stand.y, r['A pelvis'] / 100 + travel.z)))
    else:  # pelvis at the sheet's height, each ball of foot on its spot, knees solved
        drop = (TABLE[0][COLS.index('A pelvis') + 1] - r['A pelvis']) / 100
        move_bone_to(A, 'pelvis', Vector((stand.x, stand.y, REST_PELVIS_Z - drop)))
        fwd = posing.axis(A, 'fwd')
        for s, ball in feet_home(stand, f >= STANDING).items():
            ahead, rise = BALL_FROM_ANKLE[s]
            common.two_bone(A, 'thigh_' + s, 'calf_' + s, 'foot_' + s, ball - fwd * ahead + Vector((0, 0, rise)), fwd)
            aim(A, 'foot_' + s, **common.frame_vec(A, (ball - bone_world(A, 'foot_' + s)).normalized()))
    # right arm: out from the side by `shoulder`, forearm folded across towards the collarbone by `elbow`
    fwd, up, left = body_dirs(A)
    a, e = math.radians(r['A shoulder']), math.radians(r['A elbow'])
    u = (-up * math.cos(a) - left * math.sin(a) + fwd * 0.15).normalized()
    w = fwd * 0.6 + up * 0.8
    w = (w - u * w.dot(u)).normalized()
    if target is not None and IMPACT - 8 <= f <= IMPACT + 6:  # the upper arm reaches for B's breastbone
        k = ease((f - (IMPACT - 8)) / 6) * (1 - ease((f - (IMPACT + 2)) / 4))
        want = (target - bone_world(A, 'upperarm_r')).normalized()
        u = (u * (1 - k) + want * k).normalized()
        w = (w - u * w.dot(u)).normalized()
    fore = u * math.cos(e) + w * math.sin(e)
    aim(A, 'upperarm_r', fwd=u.dot(fwd), up=u.dot(up), left=u.dot(left))
    aim(A, 'lowerarm_r', fwd=fore.dot(fwd), up=fore.dot(up), left=fore.dot(left))
    fist(A, 'r')
    # free arm out for balance, reaching up at the top of the jump
    reach = max(0.0, min(1.0, -torso / 30)) if f < IMPACT else 0.3
    aim(A, 'upperarm_l', fwd=0.15, up=-0.6 + 1.0 * reach, left=0.8)
    aim(A, 'lowerarm_l', fwd=0.3, up=-0.3 + 0.8 * reach, left=0.6)
    if airborne:
        rest_on_mat(A, 'Body_A', only_if_below=True)


def elbow_point(ob):
    """The point of the right elbow."""
    joint = bone_world(ob, 'lowerarm_r')
    back = (joint - bone_world(ob, 'hand_r')).normalized()
    return joint + back * 0.04


def breastbone(ob):
    return bone_world(ob, 'spine_03') + posing.axis(ob, 'fwd') * 0.18  # include elbow clearance above the sternum


A, B = wrestler('A'), wrestler('B')
for ob in (A, B):
    clear_constraints(ob)
new_action(A, SHEET['actions']['A'])
new_action(B, SHEET['actions']['B'])
posing.measure_rest(A)
BALL_FROM_ANKLE = {}
reset(A)
place(A, 0, 0, 0)
REST_PELVIS_Z = bone_world(A, 'pelvis').z
for side in ('l', 'r'):
    ankle, ball = bone_world(A, 'foot_' + side), bone_world(A, 'ball_' + side)
    BALL_FROM_ANKLE[side] = ((ball - ankle).dot(posing.axis(A, 'fwd')), ankle.z - ball.z)

# A starts on B's far side with his feet level with B's lower ribs.
pose_B(row_at(1))
START = Vector((bone_world(B, 'spine_01').x, BESIDE, 0))
# Fit the flight: where must A's pelvis travel so the point of his elbow lands on B's breastbone?
pose_B(row_at(IMPACT))
target = breastbone(B)
pose_A(IMPACT, row_at(IMPACT), Vector((0, 0, 0)), target)
upper = (bone_world(A, 'lowerarm_r') - bone_world(A, 'upperarm_r')).length + 0.03  # the elbow sinks 3 cm


def fit_flight(prop):
    """Put the shoulder one upper arm from the breastbone, on A's side of it; lift him only if it cannot reach."""
    travel = Vector((0, 0, 0))
    for _ in range(4):
        pose_A(IMPACT, row_at(IMPACT), travel, target, prop)
        sh = bone_world(A, 'upperarm_r')
        dz = sh.z - target.z
        if dz < 0.15:  # the shoulder must be above the chest to drive the elbow down onto it
            travel.z += 0.15 - dz
            dz = 0.15
        h = math.sqrt(max(0.0, upper * upper - dz * dz))
        travel.x += target.x - sh.x
        travel.y += target.y + h - sh.y
    return travel


PROP = 0.0
for PROP in range(0, 65, 5):  # lean back less until his hip can stay on the mat
    travel = fit_flight(PROP)
    if travel.z <= 0.03:
        break
pose_A(IMPACT, row_at(IMPACT), travel, target, PROP)
miss = (elbow_point(A) - target).length
print(f'FIT A leans back {PROP} deg less at impact, travels {travel.x * 100:.1f} cm along, {travel.y * 100:.1f} cm '
      f'across; pelvis {travel.z * 100:+.1f} cm from the sheet; the elbow lands {miss * 100:.1f} cm from the breastbone')
SETUP = {'stance': {'A': START.x, 'B': BX}, 'targets': [], 'grips': [], 'prop_deg': PROP,
         'travel_cm': [round(v * 100, 2) for v in travel]}


def prop_at(f):
    """The lean correction comes in during the fall and goes once the elbow has landed and he sinks to the mat."""
    if f <= IMPACT:
        return PROP * ease((f - (IMPACT - 16)) / 16)
    return PROP * (1 - ease((f - IMPACT) / 12))


def travel_at(f):
    """Across the ring A moves during the flight and stays; the height correction is gone once he is down."""
    t = ease((f - TAKEOFF) / (IMPACT - TAKEOFF))
    z = travel.z * (t if f <= IMPACT else max(0.0, 1 - (f - IMPACT) / 4))
    return Vector((travel.x * t, travel.y * t, z))


EVERY = [1 + 2 * k for k in range(int(common.out_frame(TIME, TABLE[-1][0])) + 1)]
frames = sorted({r[0] for r in TABLE} | set(EVERY))
done, keys = set(), []
for f in frames:
    out = common.out_frame(TIME, f)
    if out in done:
        continue
    done.add(out)
    r = row_at(f)
    ops_b = common.record(pose_B, r)
    key(B, out, ())
    ops_a = common.record(pose_A, f, r, travel_at(f), breastbone(B), prop_at(f))
    key(A, out, ())
    keys.append({'sheet': f, 'frame': out, 'grips': {}, 'order': ['B', 'A'], 'A': ops_a, 'B': ops_b})

print('MOVE', SHEET['move'], len(done), 'keys over', common.out_frame(TIME, TABLE[-1][0]), 'frames at 30fps')
common.write_spec(HERE, SHEET, 'drop', SETUP, keys)
bpy.ops.wm.save_mainfile()
