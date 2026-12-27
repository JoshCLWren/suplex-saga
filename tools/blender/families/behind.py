"""Rear waistlock family, built from the German suplex sheet."""
import json
import math
import os
import sys

import bpy
from mathutils import Vector

FAMILIES = os.path.dirname(os.path.abspath(__file__))
HERE = os.path.dirname(FAMILIES)
sys.path[:0] = [HERE, FAMILIES]
import common
import posing
from posing import (
    aim, axis, bend, bone_world, clear_constraints, grip_point, key, new_action,
    place, move_bone_to, relax_arms, reset, rest_on_mat, shift, surface_target, turn, wrestler,
)

SHEET = json.load(open(os.path.join(HERE, sys.argv[sys.argv.index('--') + 1])))
P = SHEET['phases']
A, B = wrestler('A'), wrestler('B')
SETUP = {
    'stance': {'A': 0.0, 'B': 0.35},
    'targets': [
        {'id': 'waist_near', 'on': 'B', 'bone': 'pelvis', 'offset': [.10, .13, .19]},
        {'id': 'waist_far', 'on': 'B', 'bone': 'pelvis', 'offset': [.10, .13, -.19]},
    ],
    'grips': [
        {'id': 'waist_l', 'actor': 'A', 'bone': 'lowerarm_l', 'target': 'waist_near',
         'chain': 2, 'elbow': [.1, -.25, .5]},
        {'id': 'waist_r', 'actor': 'A', 'bone': 'lowerarm_r', 'target': 'waist_far',
         'chain': 2, 'elbow': [.1, -.25, -.5]},
    ],
}
men = {'A': A, 'B': B}
for n, ob in men.items():
    clear_constraints(ob)
    new_action(ob, SHEET['actions'][n])
    reset(ob)
    place(ob, SETUP['stance'][n])
targets = {t['id']: surface_target(t['id'], men[t['on']], t['bone'], t['offset']) for t in SETUP['targets']}
grips = [grip_point(A, g['bone'], targets[g['target']], chain=2, name=g['id'], elbow=g['elbow'])
         for g in SETUP['grips']]
feet = {s: bone_world(A, 'foot_' + s).copy() for s in ('l', 'r')}
# The feet are spatial anchors; use replayable joint aim operations to keep each at its mark.
def local_dir(ob, v):
    return common.frame_vec(ob, Vector(v))

def pose_a(f, torso, knees, hips):
    reset(A)
    place(A, 0, 0, torso)
    relax_arms(A)
    bend(A, 'spine_01', -12 if f >= 43 and f <= 90 else 0)
    bend(A, 'neck_01', 25 if f >= 49 and f <= 94 else 8)
    # Move the waist backwards as the bridge forms, keep knees over the planted shoes.
    x = -.06 - .17 * min(1, max(0, (f-43)/25))
    z = min(.94, hips / 100)
    if 54 <= f <= 94:
        z = max(z, .62)
    if f >= 98:
        x -= .30 * min(1, (f-98)/12)
    move_bone_to(A, 'pelvis', Vector((x, 0, z)))
    for s in ('l', 'r'):
        common.two_bone(A, 'thigh_'+s, 'calf_'+s, 'foot_'+s, feet[s], Vector((1,0,0)))
        aim(A, 'foot_'+s, **local_dir(A, (1, 0, -.5)))
    if f > 90:
        shift(A, 0, -.85*min(1,(f-90)/8), 0)
    if f > 94:
        rest_on_mat(A, 'Body_A')
    elif f > 43:
        rest_on_mat(A, 'Body_A', only_if_below=True)

def pose_b(f, torso, knees, hips, flex):
    reset(B)
    # B begins facing the same direction as A; the 180-degree turn changes the tilt sign.
    place(B, 0, 0, -torso)
    turn(B, 180)
    relax_arms(B)
    bend(B, 'spine_03', 22*min(1,max(0,(f-56)/12)) if f <= 98 else 0)
    bend(B, 'neck_01', 70 if 58 <= f <= 98 else (45 if f >= 49 else 8))
    for s in ('l','r'):
        bend(B, 'thigh_'+s, -flex)
        bend(B, 'calf_'+s, knees)
        if f >= 52:
            aim(B, 'upperarm_'+s, fwd=.3, up=.15, left=(.8 if s=='l' else -.8))
    if f <= 42:
        p = bone_world(A, 'pelvis') + Vector((.47,0,(hips-common.lerp_table(SHEET['table'],f)[4])/100))
        move_bone_to(B, 'pelvis', p)
        rest_on_mat(B, 'Body_B')
    else:
        p = bone_world(A, 'pelvis') + axis(A,'fwd')*.48 + axis(A,'up')*.06
        p.x -= .24 * min(1,max(0,(f-54)/14))
        if 58 <= f < P['touchdown']:
            # Continuous fall towards the mat without an abrupt impact snap.
            lift = (P['touchdown'] - f) / (P['touchdown'] - 58)
            move_bone_to(B, 'pelvis', p)
            rest_on_mat(B,'Body_B', .94*lift)
            return
        if f >= P['touchdown']:
            p.x = -.84
            p.y = 0
        if f >= 94:
            t = min(1,(f-94)/14)
            p = p.lerp(Vector((-.85,0,.18)),t)
        move_bone_to(B, 'pelvis', p)
        if f >= P['touchdown']:
            rest_on_mat(B,'Body_B')
        else:
            rest_on_mat(B,'Body_B', .04, only_if_below=True)

frames = sorted(set(range(1, 157, 2)) | {r[0] for r in SHEET['table']} | {r[0] for r in SHEET['grips']})
done, keys = set(), []
for f in frames:
    out = common.out_frame(SHEET['timing'], f)
    if out in done:
        continue
    done.add(out)
    a,b,ak,bk,ah,bh,el,flex = common.lerp_table(SHEET['table'],f)
    weight = common.lerp_table(SHEET['grips'],f)[0]
    for c in grips:
        c.influence = weight
    ops_a = common.record(pose_a,f,a,ak,ah)
    ops_b = common.record(pose_b,f,b,bk,bh,flex)
    key(A,out,grips)
    key(B,out)
    keys.append({'sheet':f,'frame':out,'grips':{g['id']:weight for g in SETUP['grips']},'A':ops_a,'B':ops_b})
common.write_spec(HERE,SHEET,'behind',SETUP,keys)
bpy.ops.wm.save_mainfile()
