"""Running family: independent staged approach, strike, recoil and recovery from a move sheet.

Build on a copy of the rig, then validate and replay the resulting spec.
"""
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
import movespec
from posing import (aim, bend, bone_world, clear_constraints, fist, key, new_action,
                    place, relax_arms, reset, rest_on_mat, shift, turn, wrestler)


def canonical(value):
    """Canonical numeric arguments, identical in independent build and replay."""
    if isinstance(value, float):
        return round(value, 4) or 0.0
    if isinstance(value, list):
        return [canonical(v) for v in value]
    if isinstance(value, dict):
        return {k: canonical(v) for k, v in value.items()}
    return value


def canonical_step(fn):
    def apply(ob, *args, **kw):
        recording = posing.RECORD
        if recording is None:
            return fn(ob, *args, **kw)
        step = canonical(posing._op(fn.__name__, ob, args, kw))
        recording.append((posing._actor(ob), step))
        posing.RECORD = None
        try:
            return movespec.run_step(ob, step)
        finally:
            posing.RECORD = recording
    return apply


aim = canonical_step(aim)
bend = canonical_step(bend)
place = canonical_step(place)
shift = canonical_step(shift)
turn = canonical_step(turn)
fist = canonical_step(fist)
relax_arms = canonical_step(relax_arms)
rest_on_mat = canonical_step(rest_on_mat)
common.aim = aim

SHEET = json.load(open(os.path.join(HERE, sys.argv[sys.argv.index('--') + 1])))
PHASE = SHEET['phases']
A, B = wrestler('A'), wrestler('B')
SETUP = {'stance': SHEET['stance'], 'targets': [], 'grips': []}
for n, ob in (('A', A), ('B', B)):
    clear_constraints(ob)
    new_action(ob, SHEET['actions'][n])
    reset(ob)
    place(ob, SETUP['stance'][n])


def values(table, f):
    return smooth_values(SHEET[table], f)


def smooth_values(rows, f):
    # Shape-preserving cubic, including flat support intervals. This avoids
    # stopping and restarting at each intermediate flight key.
    if f <= rows[0][0]:
        return rows[0][1:]
    if f >= rows[-1][0]:
        return rows[-1][1:]
    for i,(a,b) in enumerate(zip(rows,rows[1:])):
        if not a[0] <= f <= b[0]:
            continue
        dt=b[0]-a[0]
        t=(f-a[0])/dt
        out=[]
        for j in range(1,len(a)):
            d=(b[j]-a[j])/dt
            prev=(a[j]-rows[i-1][j])/(a[0]-rows[i-1][0]) if i else d
            after=(rows[i+2][j]-b[j])/(rows[i+2][0]-b[0]) if i+2<len(rows) else d
            m0=2*d*prev/(d+prev) if d*prev>0 else 0
            m1=2*d*after/(d+after) if d*after>0 else 0
            out.append((2*t**3-3*t*t+1)*a[j]+(t**3-2*t*t+t)*dt*m0+
                       (-2*t**3+3*t*t)*b[j]+(t**3-t*t)*dt*m1)
        return out


def row_at(f):
    return dict(zip(SHEET['columns'][1:], values('table', f)))


def put_pelvis(ob, target):
    delta = target - bone_world(ob, 'pelvis')
    shift(ob, *delta)


def feet(ob, f, tracks, heading):
    for side in 'lr':
        target = Vector(smooth_values(tracks[side], f))
        common.two_bone(ob, 'thigh_'+side, 'calf_'+side, 'foot_'+side, target, heading)
        aim(ob, 'foot_'+side, **common.frame_vec(ob, heading+Vector((0,0,-.5))))


def direction(ob, bone, vector):
    aim(ob, bone, **common.frame_vec(ob, vector.normalized()))


def pose_B(f, r):
    reset(B)
    x, y, z, lift = values('b_path', f)
    # The B path supplies pelvis travel and mesh clearance separately; the sheet
    # supplies the falling torso, trailing legs and chin tuck.
    tilt = -r['B torso'] + values('landing_tilt',f)[0] if f >= PHASE['recoil'] else 0
    place(B, 0, 0, tilt)
    relax_arms(B)
    if f < PHASE['recoil']:
        bend(B, 'spine_01', r['B torso']*.5)
        bend(B, 'spine_02', r['B torso']*.5)
    recoil = min(1.,max(0.,(f-PHASE['impact'])/(PHASE['land']-PHASE['impact'])))
    bend(B,'neck_01', 38*recoil)
    for side,i in (('r',1),('l',-1)):
        bend(B, 'thigh_'+side, -r['B hips'])
        bend(B, 'calf_'+side, r['B knees'] + 3*i)
        bend(B, 'foot_'+side, -r['B knees']*.36)
        # Smoothly unfold the near guard after the strike passes. The blend
        # avoids a one-frame switch between the guarded and recoiling arm.
        open_weight = min(1.,max(0.,(f-PHASE['release'])/6)) if side == 'r' else 1.
        u = Vector((-.12,-.95,.38)).lerp(
            Vector((.12,-1+.55*recoil,-i*(.18+.65*recoil))),open_weight)
        l = Vector((-.1,-.7,.32)).lerp(
            Vector((.4,.75-.55*recoil,i*.18)),open_weight)
        aim(B,'upperarm_'+side,fwd=u.x,up=u.y,left=u.z)
        aim(B,'lowerarm_'+side,fwd=l.x,up=l.y,left=l.z)
    put_pelvis(B,Vector((x,y,z)))
    if f < PHASE['release']:
        feet(B,f,SHEET['b_feet'],Vector((-1,0,0)))
    elif f < PHASE['takeoff_blend_end']:
        weight=(f-PHASE['release'])/(PHASE['takeoff_blend_end']-PHASE['release'])
        weight=weight*weight*(3-2*weight)
        for side in 'lr':
            anchor=Vector(smooth_values(SHEET['b_feet'][side],f))
            free=bone_world(B,'foot_'+side)
            common.two_bone(B,'thigh_'+side,'calf_'+side,'foot_'+side,
                            anchor.lerp(free,weight),posing.axis(B,'fwd'))
            direction(B,'foot_'+side,Vector((-1,0,-.5)).lerp(posing.axis(B,'fwd'),weight))
    # Throw open both arms after impact, then settle on the mat beside B.
    slap=min(1.,max(0.,(f-52)/3))
    if slap:
        for side, sign in [('l',-1),('r',1)]:
            for bone,vec in [('upperarm_'+side,Vector((.2,sign,.02))),
                             ('lowerarm_'+side,Vector((.85,sign*.16,-.33)))]:
                child='lowerarm_'+side if bone.startswith('upper') else 'hand_'+side
                original=bone_world(B,child)-bone_world(B,bone)
                direction(B,bone,original.normalized().lerp(vec.normalized(),slap))
    # At the end the free arm settles beside B and the other holds his chest.
    if f >= PHASE['settle']:
        w=min(1.,(f-PHASE['settle'])/(PHASE['end']-PHASE['settle']))
        for bone,vec in [('upperarm_l',Vector((-.4,-.8,.02))),
                         ('lowerarm_l',Vector((-.7,-.3,.02)))]:
            original=bone_world(B, 'lowerarm_l' if bone=='upperarm_l' else 'hand_l')-bone_world(B,bone)
            direction(B,bone,original.normalized().lerp(vec.normalized(),w))
        target=bone_world(B,'spine_03')+posing.axis(B,'fwd')*.17
        common.two_bone(B,'upperarm_r','lowerarm_r','hand_r',
                        bone_world(B,'hand_r').lerp(target,w),Vector((0,.8,.2)))
    rest_on_mat(B,'Body_B',lift,only_if_below=False)


def pose_A(f,r):
    reset(A)
    x,y,z,yaw,lift = values('a_path',f)
    place(A,0,0,0)
    turn(A,yaw)
    relax_arms(A)
    bend(A,'spine_01',r['A torso']*.55)
    bend(A,'spine_02',r['A torso']*.45)
    bend(A,'spine_03',r['A twist'],about='up')
    bend(A,'neck_01',-r['A twist']*.75,about='up')
    bend(A,'neck_01',-r['A torso']*.35)
    put_pelvis(A,Vector((x,y,z)))
    heading=Vector((math.cos(math.radians(yaw)),math.sin(math.radians(yaw)),0))
    feet(A,f,SHEET['a_feet'],heading)
    # The art sheet supplies a running arm sweep rather than a static extended
    # silhouette. Its contact-target blend is limited to the contact window.
    elevation=math.radians(r['A arm'])
    sweep=math.radians(r['A sweep'])
    left=(bone_world(A,'upperarm_l')-bone_world(A,'upperarm_r')).normalized()
    up=(bone_world(A,'spine_03')-bone_world(A,'spine_01')).normalized()
    forward=left.cross(up).normalized()
    up=forward.cross(left).normalized()
    direction(A,'upperarm_r',forward*math.sin(elevation)*math.sin(sweep)
              -up*math.cos(elevation)-left*math.sin(elevation)*math.cos(sweep))
    weight=values('strike_fit',f)[0]
    if weight:
        shoulder=bone_world(A,'upperarm_r')
        target=bone_world(B,'spine_02')+Vector(SHEET['target_offset'])+Vector(values('release_target_offset',f))
        v=bone_world(A,'lowerarm_r')-shoulder
        # Spherical interpolation avoids a near-zero blend when the arm
        # changes from across the chest to the release sweep.
        direction(A,'upperarm_r',v.normalized().slerp((target-shoulder).normalized(),weight))
    upper=(bone_world(A,'lowerarm_r')-bone_world(A,'upperarm_r')).normalized()
    bend_dir=(-heading*.65 + Vector((0,0,.75))).lerp(Vector((-1,1,-.2)),weight)
    inward=bend_dir-upper*bend_dir.dot(upper)
    angle=math.radians(r['A elbow']*(1-weight)+90*weight)
    direction(A,'lowerarm_r',upper*math.cos(angle)+inward.normalized()*math.sin(angle))
    # Other arm follows the running rhythm, not the striking contact.
    aim(A,'upperarm_l',fwd=-.6*math.sin(sweep),up=-.8,left=.18)
    u=(bone_world(A,'lowerarm_l')-bone_world(A,'upperarm_l')).normalized()
    toward=heading + Vector((0,0,.4))
    pole=(toward-u*toward.dot(u)).normalized()
    angle=math.radians(85)
    direction(A,'lowerarm_l',u*math.cos(angle)+pole*math.sin(angle))
    if 33 <= f <= 45:
        # Reviewed impact key directions, fitted against the posed chest mesh.
        v=Vector(values('impact_arm',f))
        direction(A,'upperarm_r',v)
    fist(A,'l')
    rest_on_mat(A,'Body_A',lift,only_if_below=False)


def camera_side(ob):
    # Rotate the entire stage about the mat centre to show the striking arm.
    pos=bone_world(ob,'pelvis')
    angle=math.radians(SHEET['stage_angle'])
    turn(ob,SHEET['stage_angle'])
    put_pelvis(ob,Vector((pos.x*math.cos(angle)-pos.y*math.sin(angle)-1.75,
                          pos.x*math.sin(angle)+pos.y*math.cos(angle)+.50,pos.z)))

frames=[min(PHASE['end'],1+2*i) for i in range(common.out_frame(SHEET['timing'],PHASE['end'])+1)]
keys=[]
done=set()
for f in frames:
    out=common.out_frame(SHEET['timing'],f)
    if out in done:
        continue
    done.add(out)
    r=row_at(f)
    ops_b=common.record(pose_B,f,r)
    ops_a=common.record(pose_A,f,r)
    ops_b+=common.record(camera_side,B)
    ops_a+=common.record(camera_side,A)
    key(B,out)
    key(A,out)
    keys.append({'sheet':f,'frame':out,'grips':{},'order':['B','A'],'B':ops_b,'A':ops_a})
common.write_spec(HERE,SHEET,'running',canonical(SETUP),canonical(keys))
bpy.ops.wm.save_mainfile()
