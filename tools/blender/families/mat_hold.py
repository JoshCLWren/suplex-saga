"""Grounded mat holds: support tracks, controlled chest extension and arm/seat contact."""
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
END = SHEET['table'][-1][0]
FIT = SHEET['fit']
A, B = wrestler('A'), wrestler('B')
SETUP = {'stance': SHEET['stance'], 'targets': [], 'grips': []}
for n, ob in (('A', A), ('B', B)):
    clear_constraints(ob)
    new_action(ob, SHEET['actions'][n])
    reset(ob)
    place(ob, SETUP['stance'][n])


def value(table, frame):
    return common.lerp_table(SHEET[table], frame)


def direction(ob, bone, vector):
    aim(ob, bone, **common.frame_vec(ob, vector.normalized()))


def pelvis(ob, target):
    shift(ob, *(Vector(target)+Vector((FIT['stage_x'],0,0))-bone_world(ob, 'pelvis')))


def pose_b(f, r, grip):
    reset(B)
    # B faces down and +X, with the lower body anchored rather than lifted.
    extension=90-r['B torso']
    # The prone rig needs a shallow pelvic tilt to rest on its belly and thighs,
    # rather than on its cheek with hips suspended. Fade into the arch.
    prone_fit=12*max(0,1-extension/20)
    place(B, 0, 0, -95+prone_fit+extension*.60)
    turn(B, 180)
    bend(B,'pelvis',-extension*.28)
    bend(B,'spine_01',-extension*.62)
    bend(B,'spine_02',-extension*.55)
    bend(B,'spine_03',-extension*.25)
    split=FIT['chin_neck_split']*value('grips',f)[2]
    bend(B,'neck_01',-r['B neck']*(1-split))
    bend(B,'Head',-r['B neck']*split)
    if f < FIT['prone_cheek_until'] or f >= FIT['prone_cheek_after']:
        bend(B,'neck_01',35,about='up')
    pelvis(B,(0,0,.19))
    for side, sign in (('l',1),('r',-1)):
        direction(B,'thigh_'+side,Vector((-.99,.07*sign,-.035)))
        k=math.radians(r['B knee_'+side])
        direction(B,'calf_'+side,Vector((-math.cos(k),.06*sign,math.sin(k))))
        direction(B,'foot_'+side,Vector((-.95,.10*sign,-.15)))
        s=math.radians(r['B shoulders'])
        direction(B,'upperarm_'+side,Vector((-math.sin(s)-.35*grip,.72*sign,-.10+.85*grip)))
        direction(B,'lowerarm_'+side,Vector((.95,.3*sign,.02)))
        fist(B,side,0.0)
    # Ground adjustment follows the final arm pose, not its provisional shape.


def pose_a(f,r):
    reset(A)
    place(A,0)
    relax_arms(A)
    lean=r['A torso']+value('reach_lean',f)[0]
    bend(A,'spine_01',lean*.35)
    bend(A,'spine_02',lean*.35)
    bend(A,'spine_03',lean*.3)
    chin=value('grips',f)[2]
    bend(A,'spine_03',value('chin_yaw_track',f)[0],about='up')
    x,z=value('seat',f)
    arch_shift=.13*max(0,(90-r['B torso'])/40)
    x-=arch_shift
    y=value('clear_y_track',f)[0]
    pelvis(A,(x,y,z))
    for side in 'lr':
        target=Vector(value_track(side,f))+Vector((FIT['stage_x'],0,0))
        common.two_bone(A,'thigh_'+side,'calf_'+side,'foot_'+side,target,Vector((1,0,.15)))
        direction(A,'foot_'+side,Vector((1,.25 if side=='l' else -.25,-.35)))
    rest_on_mat(A,'Body_A',0,only_if_below=False)


def value_track(side,f):
    return common.lerp_table(SHEET['foot_tracks'][side],f)


def arm_b(f,r,w):
    for side, sign in (('l',1),('r',-1)):
        shoulder=bone_world(B,'upperarm_'+side)
        if w:
            thigh=bone_world(A,'thigh_'+side).lerp(bone_world(A,'calf_'+side),.8)
            # Hook the upper arm onto the inside/top of the corresponding thigh.
            target=thigh+Vector((.015,.26*sign,.25))
            old=bone_world(B,'lowerarm_'+side)
            hook_direction=(old-shoulder).normalized().lerp((target-shoulder).normalized(),w)
            release=common.pulse(f,*FIT['hook_release_pulse'])
            direction(B,'upperarm_'+side,hook_direction+Vector((.30*release,.15*sign*release,0)))
            # The forearm hangs down from the hooked upper arm: use the sheet's
            # actual elbow flexion, not a fixed nearly-horizontal direction.
            upper=(bone_world(B,'lowerarm_'+side)-bone_world(B,'upperarm_'+side)).normalized()
            down=Vector((0,.10*sign,-1))
            down=(down-upper*down.dot(upper)).normalized()
            angle=math.radians(r['B elbows'])
            hang=upper*math.cos(angle)+down*math.sin(angle)
            # As the thighs release, unfold the forearms toward the mat
            # rather than forcing B's pelvis up to clear a low wrist.
            free=Vector((.95,.25*sign,.02)).normalized()
            blend=min(1,w*2) if f>=FIT['hook_release_pulse'][0]-2 else 1
            direction(B,'lowerarm_'+side,free.lerp(hang,blend))
        else:
            # Keep the prone forearms on the mat, not beneath the chest.
            direction(B,'lowerarm_'+side,Vector((.95,.25*sign,.02)))


def arm_a(f, r, grip, chin):
    for side, sign in (('l',1),('r',-1)):
        fist(A,side,.15)
        if grip:
            target=bone_world(B,'upperarm_'+side).lerp(bone_world(B,'lowerarm_'+side),.75)
            target+=Vector((0,.128*sign,.175))
        elif chin:
            release=common.pulse(f,199,4)
            offset=FIT['chin_near_offset'] if side=='r' else FIT['chin_offset']
            target=bone_world(B,'Head')+Vector((offset[0]+.05*release,(offset[1]+.07*release)*sign,offset[2]+.10*release+.055*common.pulse(f,57,3)))
        else:
            aim(A,'upperarm_'+side,fwd=.35,up=-1,left=.22*sign)
            aim(A,'lowerarm_'+side,fwd=.75,up=-.65,left=.2*sign)
            continue
        blend=max(grip,chin)
        reach_origin=bone_world(A,'hand_'+side)
        if chin:
            reach=common.pulse(f,*FIT['hand_approach_pulse'])+common.pulse(f,*FIT['hand_release_pulse'])
            reach_origin+=Vector((.30,.12*sign,.19))*reach
            reach_origin+=Vector((.14,.04*sign,.22))*common.pulse(f,57,5)
            reach_origin+=Vector((.04,.13*sign,.13))*common.pulse(f,199,4)
        target=reach_origin.lerp(target,blend)
        common.two_bone(A,'upperarm_'+side,'lowerarm_'+side,'hand_'+side,target,Vector((-.35,1.4*sign,.6)) if grip else Vector((FIT['chin_pole'][0],FIT['chin_pole'][1]*sign,FIT['chin_pole'][2])))
        direction(A,'hand_'+side,Vector((-.3,-.9*sign,.34)) if chin else Vector((.35,-.15*sign,.08)))
        fist(A,side,.3*blend)


frames=[min(END,1+2*i) for i in range(common.out_frame(SHEET['timing'],END)+1)]
keys=[]
for f in frames:
    out=common.out_frame(SHEET['timing'],f)
    r=dict(zip(SHEET['columns'][1:],value('table',f)))
    grip,hook,chin=value('grips',f)
    # Measure A leg anchors before fitting B arms. Record steps for both
    # actors independently; resulting operations are absolute within actor frames.
    b0=common.record(pose_b,f,r,grip)
    a0=common.record(pose_a,f,r)
    b1=common.record(arm_b,f,r,hook)
    b1+=common.record(lambda:rest_on_mat(B,'Body_B',0,only_if_below=False))
    a1=common.record(arm_a,f,r,grip,chin)
    key(B,out)
    key(A,out)
    keys.append({'sheet':f,'frame':out,'grips':{},'order':['B','A'],
                 'B':b0+b1,'A':a0+a1})
common.write_spec(HERE,SHEET,'mat_hold',canonical(SETUP),canonical(keys))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_mainfile()
