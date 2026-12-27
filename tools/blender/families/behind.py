"""Rear waistlock family: poses the rear grasp, lift, bridge and release from sheet phases."""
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
from posing import (
    aim, axis, bend, bone_world, clear_constraints, grip_point, key, new_action,
    place, move_bone_to, relax_arms, reset, rest_on_mat, roll, surface_target, turn, wrestler,
)

def canonical(value):
    # Blender's final floating digits vary across versions and platforms. 4 places
    # preserve sub-millimetre data while avoiding false exact-JSON replay failures.
    if isinstance(value, float):
        return round(value, 4) or 0.0
    if isinstance(value, list):
        return [canonical(v) for v in value]
    if isinstance(value, dict):
        return {k: canonical(v) for k, v in value.items()}
    return value


def canonical_step(fn):
    # Keep the independently built pose at exactly the precision we serialize,
    # one operation at a time (rather than replaying the entire completed spec).
    def apply(ob,*args,**kw):
        recording = posing.RECORD
        if recording is None:
            return fn(ob,*args,**kw)
        step = canonical(posing._op(fn.__name__,ob,args,kw))
        recording.append((posing._actor(ob),step))
        posing.RECORD = None
        try:
            return movespec.run_step(ob,step)
        finally:
            posing.RECORD = recording
    return apply


# Only this standalone family's recording/solving uses canonical operations;
# the shared modules and the other families' serialization remain untouched.
aim = canonical_step(aim)
bend = canonical_step(bend)
place = canonical_step(place)
move_bone_to = canonical_step(move_bone_to)
relax_arms = canonical_step(relax_arms)
rest_on_mat = canonical_step(rest_on_mat)
roll = canonical_step(roll)
turn = canonical_step(turn)
common.aim = aim


SHEET = json.load(open(os.path.join(HERE, sys.argv[sys.argv.index('--') + 1])))
P = SHEET['phases']
A, B = wrestler('A'), wrestler('B')
SETUP = {'stance': {'A': 0.0, 'B': 0.35}, 'targets': [], 'grips': []}
men = {'A': A, 'B': B}
for n, ob in men.items():
    clear_constraints(ob)
    new_action(ob, SHEET['actions'][n])
    reset(ob)
    place(ob, SETUP['stance'][n])
feet_a = {s: bone_world(A, 'foot_' + s).copy() for s in ('l', 'r')}
turn(B, 180)
feet_b = {s: bone_world(B, 'foot_' + s).copy() for s in ('l', 'r')}


def progress(f, start, end):
    t = min(1., max(0., (f - P[start]) / (P[end] - P[start])))
    return t * t * (3 - 2 * t)


def smooth_table(rows, frame):
    # Shape-preserving Hermite interpolation, with a common tangent at each key.
    if frame <= rows[0][0]:
        return list(rows[0][1:])
    if frame >= rows[-1][0]:
        return list(rows[-1][1:])
    for i, (a,b) in enumerate(zip(rows,rows[1:])):
        if not a[0] <= frame <= b[0]:
            continue
        dt = b[0]-a[0]
        t = (frame-a[0])/dt
        out = []
        for col in range(1,len(a)):
            d = (b[col]-a[col])/dt
            prev = (a[col]-rows[i-1][col])/(a[0]-rows[i-1][0]) if i else d
            after = (rows[i+2][col]-b[col])/(rows[i+2][0]-b[0]) if i+2 < len(rows) else d
            m0 = 2*d*prev/(d+prev) if d*prev>0 else 0
            m1 = 2*d*after/(d+after) if d*after>0 else 0
            out.append((2*t**3-3*t*t+1)*a[col]+(t**3-2*t*t+t)*dt*m0+
                       (-2*t**3+3*t*t)*b[col]+(t**3-t*t)*dt*m1)
        return out

def local_dir(ob, v):
    return common.frame_vec(ob, Vector(v))


def anchor_legs(ob, feet, heading, pole=None):
    for s in ('l', 'r'):
        common.two_bone(ob, 'thigh_' + s, 'calf_' + s, 'foot_' + s, feet[s], heading if pole is None else pole)
        aim(ob, 'foot_' + s, **local_dir(ob, (heading.x, heading.y, -.5)))


def recovery_foot(side, f, fallback):
    step = SHEET.get('recovery_steps', {}).get(side)
    if step is None or f < P['heels_down']:
        return Vector(fallback)
    u = min(1., max(0., (f - step['from']) / (step['to'] - step['from'])))
    t = u*u*(3-2*u)
    foot = Vector(step['start']).lerp(Vector(step['end']), t)
    foot.z += step['lift'] * math.sin(math.pi*u)**2
    return foot


def pose_a(f, torso, knees, hips, elbows):
    reset(A)
    # Smooth the initial leg drive and arch instead of jumping between standing and lying solves.
    arch = progress(f, 'arch', 'tuck')
    bend_back = -12 * arch * (1 - progress(f, 'bridge_last', 'released'))
    place(A, 0, 0, torso)
    relax_arms(A)
    bend(A, 'spine_01', bend_back)
    bend(A, 'neck_01', 8 + 17 * progress(f, 'b_air', 'arch') *
         (1 - progress(f, 'bridge_last', 'released')))
    if f <= P['bridge_last']:
        x = -.06 - .25 * progress(f, 'b_air', 'touchdown')
        z = min(.94, hips / 100)
        bridge_floor = .62 - .04 * common.pulse(f, P['compress'], 4)
        z = max(z, bridge_floor * progress(f, 'arch', 'tuck'))
        move_bone_to(A, 'pelvis', Vector((x, 0, z)))
        anchor_legs(A, feet_a, Vector((1, 0, 0)))
        rest_on_mat(A, 'Body_A', only_if_below=True)
    else:
        x,y,z,rolling,yaw,lx,ly,lz,rx,ry,rz,support,lhx,lhy,lhz,rhx,rhy,rhz = smooth_table(SHEET['recovery'], f)
        roll(A, rolling)
        turn(A, yaw)
        move_bone_to(A, 'pelvis', Vector((x, y, z)))
        heading = Vector((math.cos(math.radians(yaw)), math.sin(math.radians(yaw)), 0))
        roll_weight = progress(f,'bridge_last','released') * (1-progress(f,'heels_down','kneel'))
        pole = heading.lerp(Vector((0,0,1)),roll_weight)
        anchor_legs(A, {'l':recovery_foot('l',f,(lx,ly,lz)), 'r':recovery_foot('r',f,(rx,ry,rz))}, heading,pole)
        # Follow the sheet's explicit wrist path during release and recovery. The near forearm/palm
        # supports the roll, then the wrist lifts away as the knee and foot take the body.
        weight = 1 - progress(f,'rise','recovered')
        for side,target in (('l',Vector((lhx,lhy,lhz))),('r',Vector((rhx,rhy,rhz)))):
            target = bone_world(A,'hand_'+side).lerp(target,weight)
            common.two_bone(A,'upperarm_'+side,'lowerarm_'+side,'hand_'+side,target,
                            Vector((0,1 if side=='l' else -1,-.3)))
            aim(A,'hand_'+side,**local_dir(A,(heading.x,heading.y,0)))
        rest_on_mat(A,'Body_A',only_if_below=f <= P['released'])


def pose_b(f, torso, knees, hips, flex, closeness):
    reset(B)
    place(B, 0, 0, -torso)
    turn(B, 180)
    relax_arms(B)
    bend(B, 'spine_03', 22 * progress(f, 'fling', 'touchdown') *
         (1 - progress(f, 'released', 'pelvis_down')))
    bend(B, 'neck_01', 8 + 62 * progress(f, 'arch', 'tuck') *
         (1 - progress(f, 'released', 'heels_down')))
    # The compressed knees trail the moving clasp; after impact the legs kick once then sag.
    for s in ('l','r'):
        kick = 10 * common.pulse(f, P['bridge'], 5)
        bend(B,'thigh_'+s,-flex + kick)
        bend(B,'calf_'+s,knees - kick)
        if f >= P['fling']:
            fling = progress(f,'fling','tuck') * (1-progress(f,'released','heels_down'))
            side = .8 if s == 'l' else -.8
            aim(B,'upperarm_'+s,fwd=.12+.18*fling,up=-1+1.15*fling,left=side*(.35+.65*fling))
            if f > P['released']:
                # Arms settle outward along the mat rather than holding the flight pose.
                v = Vector((-.25, .8 if s == 'l' else -.8, -.05))
                settle = progress(f,'released','heels_down')
                current = bone_world(B,'lowerarm_'+s)-bone_world(B,'upperarm_'+s)
                aim(B,'upperarm_'+s,**local_dir(B,current.normalized().lerp(v.normalized(),settle)))
                current = bone_world(B,'hand_'+s)-bone_world(B,'lowerarm_'+s)
                aim(B,'lowerarm_'+s,**local_dir(B,current.normalized().lerp(Vector((-.25,v.y,0)).normalized(),settle)))
    if f < P['b_air']:
        p = bone_world(A,'pelvis') + Vector((.48-.18*progress(f,'reach','locked'), 0, 0))
        p.z = min(.94, hips / 100)
        move_bone_to(B,'pelvis',p)
        anchor_legs(B,feet_b,Vector((1,0,0)))
        rest_on_mat(B,'Body_B',only_if_below=True)
        return
    # Carry through the waist rather than raising B at arm's length. The horizontal offset grows only
    # as B descends behind A, with the lower-back contact maintained during the lift.
    p = bone_world(A,'pelvis') + axis(A,'fwd')*(.20 + .05*(1-closeness)) + axis(A,'up')*.10
    p.x -= .26 * progress(f,'fling','touchdown')
    if f >= P['tuck'] and f < P['touchdown']:
        lift = 1 - progress(f,'tuck','touchdown')
        move_bone_to(B,'pelvis',p)
        rest_on_mat(B,'Body_B', .76*lift)
        return
    if f >= P['touchdown']:
        p.x = -.84
        p.y = 0
    if f >= P['release']:
        p = p.lerp(Vector((-.85,0,.18)),progress(f,'release','heels_down'))
    move_bone_to(B,'pelvis',p)
    if f >= P['touchdown']:
        rest_on_mat(B,'Body_B')
    else:
        rest_on_mat(B,'Body_B',.04,only_if_below=True)


def clasp_a(weight,elbows):
    # Solve the arms only after B's pelvis is positioned: both elbows point outward and the
    # two wrists meet across the front of the lower abdomen; fingers turn toward one another.
    pelvis = bone_world(B,'pelvis')
    for side,sign in (('l',1),('r',-1)):
        # Protract each shoulder around the waist rather than reaching straight ahead from the rigid T-pose.
        bend(A,'clavicle_'+side,-sign*weight*min(62,max(30,elbows*.56)),about='up')
        target = pelvis + axis(B,'fwd')*.18 + axis(B,'up')*.22 + axis(B,'left')*(sign*.14)
        existing = bone_world(A,'hand_'+side)
        common.two_bone(A,'upperarm_'+side,'lowerarm_'+side,'hand_'+side,
                        existing.lerp(target,weight) + axis(A,'left')*(sign*.17*math.sin(math.pi*weight))
                        + axis(A,'up')*(.08*math.sin(math.pi*weight)),
                        axis(A,'left')*sign-axis(A,'up')*.13)
        if weight:
            current = bone_world(A,'middle_01_'+side)-bone_world(A,'hand_'+side)
            direction = (axis(B,'left')*-sign + axis(B,'fwd')*.32).normalized()
            aim(A,'hand_'+side,**local_dir(A,current.normalized().lerp(direction,weight)))


def peel_b(weight):
    if not weight:
        return
    for side,sign in (('l',1),('r',-1)):
        forearm = bone_world(A,'lowerarm_'+side).lerp(bone_world(A,'hand_'+side),.5)
        target = forearm + axis(A,'left')*(sign*.12) + axis(A,'up')*.08
        common.two_bone(B,'upperarm_'+side,'lowerarm_'+side,'hand_'+side,
                        bone_world(B,'hand_'+side).lerp(target,weight),
                        axis(B,'left')*sign-axis(B,'up')*.2)
        along = bone_world(A,'hand_'+side)-bone_world(A,'lowerarm_'+side)
        direction = (along.normalized()-axis(A,'left')*sign*.35).normalized()
        existing = bone_world(B,'middle_01_'+side)-bone_world(B,'hand_'+side)
        aim(B,'hand_'+side,**local_dir(B,existing.normalized().lerp(direction,weight)))


# All phase landmarks and the table's time basis belong to the sheet.
frames = sorted(set(range(1, P['end'] + 1, 2)) | {r[0] for r in SHEET['table']} | {r[0] for r in SHEET['grips']})
done, keys = set(), []
reset(B)
place(B,SETUP['stance']['B'])
for f in frames:
    out = common.out_frame(SHEET['timing'],f)
    if out in done:
        continue
    done.add(out)
    a,b,ak,bk,ah,bh,el,flex = smooth_table(SHEET['table'],f)
    waist,close,peel = smooth_table(SHEET['grips'],f)
    ops_a = common.record(pose_a,f,a,ak,ah,el)
    ops_b = common.record(pose_b,f,b,bk,bh,flex,close)
    if waist:
        ops_a += common.record(clasp_a,waist,el)
    if peel:
        ops_b += common.record(peel_b,peel)
    key(A,out)
    key(B,out)
    keys.append({'sheet':f,'frame':out,'grips':{},'A':ops_a,'B':ops_b})
rounded_keys = canonical(keys)
common.write_spec(HERE,SHEET,'behind',canonical(SETUP),rounded_keys)
bpy.ops.wm.save_mainfile()
