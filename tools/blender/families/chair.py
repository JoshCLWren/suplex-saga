"""Two-handed overhead swing into a high guard, then a backward fall."""

import json
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)
import posing as p
from families.common import lerp_table, record, write_spec

AX, BX = -1.85, -0.36


def point(ob, bone, degrees, out=0):
    angle = math.radians(degrees)
    p.aim(ob, bone, math.sin(angle), -math.cos(angle), out)


def stance(ob, x, pelvis, height, tilt, feet):
    p.place(ob, x, 0)
    p.root_pose(ob, {'world': [pelvis, 0, height]})
    p.bend(ob, 'spine_01', tilt)
    p.leg_support(ob, {side: {'ankle': [ankle, y, .086], 'support': 'foot', 'foot': [1, -.5, 0]}
                       for side, ankle, y in zip('lr', feet, (.114, -.114) if x == AX else (-.114, .114))})


def swing(ob, row):
    f, tilt, lead, rear, shoulder, elbow, chair = row[:7]
    step, load = lerp_table([[1, 0, 0], [28, 0, -.06], [30, 0, -.04], [33, .1, .04],
                             [36, .2, .12], [42, .2, .19], [56, .2, .1], [96, .2, .1]], f)
    stance(ob, AX, AX + load, .89 - (lead + rear) * .0009, tilt,
           [AX + .2 + step, AX - .25])
    # Clear the brow on the lift and keep the panel above the guard on compression.
    correction, = lerp_table([[1, 0], [18, 0], [28, -26], [30, -24], [33, -20], [38, 10],
                               [40, 39], [42, 44], [48, 39], [52, 32], [56, 13], [60, 0]], f)
    upper = shoulder - tilt + correction
    for side in 'lr':
        point(ob, 'upperarm_' + side, upper)
        point(ob, 'lowerarm_' + side, upper + elbow)
        point(ob, 'hand_' + side, 90 + chair)
        p.fist(ob, side, 1)


def block(ob, row):
    f, tilt, near, far, elbow = row[0], *row[7:]
    if f <= 60:
        back, = lerp_table([[1, 0], [48, 0], [52, .07], [56, .19], [60, .29]], f)
        stance(ob, BX, BX + back, .947 - .0017 * (near + far), tilt,
               [BX - .13, BX + .13 + min(.25, 1.4 * back)])
    else:
        x, z, lift = lerp_table([[62, .365, .65, 0], [64, .44, .52, 0], [66, .5, .37, 0], [68, .55, .24, .115],
                                 [70, .59, .16, .005], [72, .6, .12, .003],
                                 [76, .61, .12, .012], [96, .62, .12, .003]], f)
        p.place(ob, BX, 0)
        p.root_pose(ob, {'pitch': -tilt, 'world': [BX + x, 0, z]})
        p.bend(ob, 'neck_01', 30)
        # The trailing boot catches before it follows the other leg up.
        lx, lz, rx, rz = lerp_table([
            [62, -.53, .14, -.04, .12], [64, -.57, .26, -.14, .19], [68, -.46, .49, -.31, .39],
            [72, -.34, .59, -.32, .61], [76, -.45, .54, -.4, .62],
            [82, -.54, .14, -.49, .29], [88, -.58, .09, -.54, .09],
            [96, -.58, .09, -.52, .09]], f)
        p.leg_support(ob, {side: {'ankle': [ax, y, az], 'pole': [1, 0, 0],
                                  'foot': [1, -.5, 0]}
                           for side, ax, y, az in [('l', lx, -.114, lz), ('r', rx, .114, rz)]})
    upper, spread = lerp_table([[1, 15, .1], [24, 22, .12], [33, 55, 0], [38, 103, -.15], [40, 96, -.15],
                                 [42, 85, -.15], [48, 48, 0], [60, 5, 1], [72, 0, 1],
                                 [76, 10, 1], [96, 84, -.24]], f)
    forearm = min(183, upper + elbow)
    for side, sign in zip('lr', (1, -1)):
        point(ob, 'upperarm_' + side, upper, sign * spread)
        point(ob, 'lowerarm_' + side, forearm)
        point(ob, 'hand_' + side, forearm - (65 if 33 <= f <= 48 else 0))
    if f >= 68:
        p.rest_on_mat(ob, 'Body_B', lift)


sheet = json.load(open(os.path.join(HERE, sys.argv[-1])))
a, b = map(p.wrestler, 'AB')
keys = []
for row in sheet['rows']:
    p.reset(a)
    p.reset(b)
    keys.append(dict(sheet=row[0], frame=max(1, (row[0] + 1) // 2), grips={},
                     A=record(swing, a, row), B=record(block, b, row)))
write_spec(HERE, sheet, 'chair', {'stance': {'A': AX, 'B': BX}}, keys)
bpy.ops.wm.save_mainfile()
