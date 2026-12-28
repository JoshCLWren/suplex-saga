"""Top-rope diving family: a supported load, explicit flight arc, chest impact and grounded recovery."""
import json
import math
import os
import sys

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [HERE, os.path.dirname(__file__)]
import common
import movespec
import posing
import proxies
import ring_corner
import rules
from posing import bone_world, clear_constraints, key, new_action, reset, wrestler


def canon(value):
    if isinstance(value, float):
        return round(value, 4) or 0.0
    if isinstance(value, list):
        return [canon(v) for v in value]
    if isinstance(value, dict):
        return {k: canon(v) for k, v in value.items()}
    return value


def recorded(fn):
    def run(ob, *args, **kw):
        recording = posing.RECORD
        if recording is None:
            return fn(ob, *args, **kw)
        step = canon(posing._op(fn.__name__, ob, args, kw))
        recording.append((posing._actor(ob), step))
        posing.RECORD = None
        try:
            return movespec.run_step(ob, step)
        finally:
            posing.RECORD = recording
    return run


aim, bend, place, shift, turn, fist, relax_arms, rest_on_mat = map(
    recorded, (posing.aim, posing.bend, posing.place, posing.shift, posing.turn,
               posing.fist, posing.relax_arms, posing.rest_on_mat))
common.aim = aim
SHEET = json.load(open(os.path.join(HERE, sys.argv[sys.argv.index('--') + 1])))
FIT = SHEET['fit']
A, B = wrestler('A'), wrestler('B')
BODY = {n: bpy.data.objects['Body_' + n] for n in 'AB'}
ring_corner.setup(True)
SURFACES = ring_corner.sample()
SETUP = {'stance': {'A': 0, 'B': FIT['b_pelvis'][0]}, 'ring': 'corner', 'targets': [], 'grips': []}
for n, ob in (('A', A), ('B', B)):
    clear_constraints(ob)
    new_action(ob, SHEET['actions'][n])
    reset(ob)
    place(ob, SETUP['stance'][n])
RADII = {n: proxies.measure_radii(ob, BODY[n]) for n, ob in (('A', A), ('B', B))}
BOOT = proxies._sole_indices(BODY['A'])
reset(A)
place(A, 0)
REST = {s: bone_world(A, 'foot_' + s) - bone_world(A, 'ball_' + s) for s in 'lr'}
BALL_Z = {s: bone_world(A, 'ball_' + s).z - min(proxies._mesh_world(BODY['A'])[BOOT['toes_' + s], 2])
          for s in 'lr'}


def ease(t):
    t = max(0, min(1, t))
    return t * t * (3 - 2 * t)


def pelvis(ob, target):
    shift(ob, *(Vector(target) - bone_world(ob, 'pelvis')))


def direction(ob, bone, v):
    aim(ob, bone, **common.frame_vec(ob, Vector(v).normalized()))


def row(f):
    return dict(zip(SHEET['columns'][1:], common.lerp_table(SHEET['table'], f)))


def pose_b(f, r):
    reset(B)
    place(B, 0, 0, 90)
    turn(B, FIT['b_yaw'])
    curl = 270 - r['B torso']
    for bone, scale in [('spine_01', .45), ('spine_02', .35), ('spine_03', .2)]:
        bend(B, bone, curl * scale)
    bend(B, 'neck_01', 4 + curl * .55)
    for s, sign in [('r', -1), ('l', 1)]:
        bend(B, 'thigh_' + s, -r['B hips'])
        bend(B, 'calf_' + s, r['B knee ' + s])
        if curl > 0:
            w = min(1, curl / 22)
            hip = bone_world(B, 'thigh_' + s)
            knee = bone_world(B, 'calf_' + s)
            direction(B, 'thigh_' + s, (knee - hip).normalized().lerp(Vector((-.85,.38,.19 + .10*w)).normalized(), w))
            old = (bone_world(B, 'foot_' + s) - bone_world(B, 'calf_' + s)).normalized()
            direction(B, 'calf_' + s, old.lerp(Vector((-.58, .45, .3 + curl / 100)).normalized(), w))
        react = ease(curl / 20)
        direction(B, 'upperarm_' + s, Vector((.72, .55 * sign, .02 + .10 * react)))
        direction(B, 'lowerarm_' + s, Vector((.88, .25 * sign, .02 + .10 * react)))
        fist(B, s, 0)
    pelvis(B, FIT['b_pelvis'])
    rest_on_mat(B, 'Body_B')


def feet(target_z, f, toe_rise=0):
    for s, sign in [('r', -1), ('l', 1)]:
        ball = Vector((FIT['foot_x'], sign * FIT['half_stance'], target_z + BALL_Z[s]))
        angle = math.radians(toe_rise)
        ankle_off = Vector((REST[s].x * math.cos(angle) + REST[s].z * math.sin(angle), REST[s].y,
                            -REST[s].x * math.sin(angle) + REST[s].z * math.cos(angle)))
        ankle = ball + ankle_off
        common.two_bone(A, 'thigh_' + s, 'calf_' + s, 'foot_' + s, ankle, Vector((1, .06 * sign, 0)))
        direction(A, 'foot_' + s, ball - bone_world(A, 'foot_' + s))
        # Correct the actual sole height, not the foot bone approximation.
        low = min(proxies._mesh_world(BODY['A'])[BOOT['foot_' + s], 2])
        if abs(low - target_z) > .003:
            ankle.z += target_z - low
            common.two_bone(A, 'thigh_' + s, 'calf_' + s, 'foot_' + s, ankle, Vector((1, .06 * sign, 0)))
            direction(A, 'foot_' + s, ball - bone_world(A, 'foot_' + s))


def arms(f, r):
    fwd, up, left = [posing.axis(A, k) for k in ('fwd', 'up', 'left')]
    ang = math.radians(r['A arms'])
    e = math.radians(r['A elbows'])
    for s, sign in [('r', -1), ('l', 1)]:
        # During load hands reach backward; launch sweeps forward and then spread.
        forward = -.5 * ease((f - 30) / 12) * (1 - ease((f - 42) / 10)) + .4 * ease((f - 42) / 14)
        side = left * sign
        u = (-up * math.cos(ang) + side * math.sin(ang) + fwd * forward).normalized()
        p = (fwd * .65 - up * .35 - side * .10)
        p = (p - u * p.dot(u)).normalized()
        fore = u * math.cos(e) + p * math.sin(e)
        direction(A, 'upperarm_' + s, u)
        direction(A, 'lowerarm_' + s, fore)
        if f <= 12:
            w = 1 - ease((f - 8) / 4)
            target = Vector(SURFACES['near' if s == 'r' else 'far']['point'])
            # The hand capsule extends beyond the wrist; leave room to grasp rope.
            reach = (target - bone_world(A, 'upperarm_' + s)).normalized()
            target -= reach * .19
            target = bone_world(A, 'hand_' + s).lerp(target, w)
            common.two_bone(A, 'upperarm_' + s, 'lowerarm_' + s, 'hand_' + s, target, Vector((-.45, sign, .25)))
            direction(A, 'hand_' + s, Vector((1,.10*sign,0)).lerp(reach,w).normalized())
        fist(A, s, .15 if f < 104 else 0)


def dominant(body):
    names = [g.name for g in body.vertex_groups]
    return [names[max(v.groups, key=lambda g: g.weight).group] if v.groups else '' for v in body.data.vertices]


TRUNK_GROUPS = {'pelvis', 'spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'}
A_OWNER = dominant(BODY['A'])
B_OWNER = dominant(BODY['B'])
A_CHEST = [i for i, name in enumerate(A_OWNER) if name in ('spine_01','spine_02','spine_03')]
B_TRUNK_FACES = [tuple(p.vertices) for p in BODY['B'].data.polygons
                 if sum(B_OWNER[i] in TRUNK_GROUPS for i in p.vertices) >= len(p.vertices) // 2 + 1]
LOWER = {s: [i for i, name in enumerate(A_OWNER) if name in
             ('calf_'+s,'foot_'+s,'ball_'+s)] for s in 'lr'}
HAND = {s: [i for i, name in enumerate(A_OWNER) if name.endswith('_'+s) and
            name.startswith(('hand_', 'thumb_', 'index_', 'middle_', 'ring_', 'pinky_'))] for s in 'lr'}
ANCHORS = {}
FIT_PREV = {}
HAND_PREV = {}


def horizontal(f):
    yaw = math.radians(50 * ease((f - 88) / 16) * (1 - ease((f - 142) / 30)))
    return Vector((math.cos(yaw),math.sin(yaw),0)), Vector((-math.sin(yaw),math.cos(yaw),0))


def fit_chest(f):
    """Fit actual torso skin to B's torso, constrained by the original capsule rules."""
    av = proxies._mesh_world(BODY['A'])
    bv = proxies._mesh_world(BODY['B'])
    tree = BVHTree.FromPolygons([Vector(v) for v in bv], B_TRUNK_FACES)
    ap = {n: tuple(proxies._point(A,s) for s in p[:2]) for n,p in proxies.PROXIES.items()
          if n in ('head','chest','torso_upper','torso_lower')}
    bp = {n: tuple(proxies._point(B,s) for s in p[:2]) for n,p in proxies.PROXIES.items()}
    allowed = {(a,b) for a in ('chest','torso_upper') for b in ('chest','torso_lower')}
    ztop = float(bv[:,2].max()) + .5
    candidates=[]
    for dx in (-.12,-.09,-.06,-.03,0,.03,.06,.09,.12):
        for dy in (-.12,-.09,-.06,-.03,0,.03,.06,.09,.12):
            gaps=[]
            for i in A_CHEST[::2]:
                x,y,z=av[i]
                location, _, _, _ = tree.ray_cast(Vector((x+dx,y+dy,ztop)),Vector((0,0,-1)))
                if location is not None:
                    gaps.append(z-location.z)
            if not gaps:
                continue
            skin=min(gaps)
            for extra in (-.006,0,.01,.025,.04,.06):
                dz=.004-skin+extra
                delta=Vector((dx,dy,dz))
                violations=[]
                contacts=[]
                for an,(a0,a1) in ap.items():
                    for bn,(b0,b1) in bp.items():
                        g=rules.seg_seg_dist(a0+delta,a1+delta,b0,b1)-RADII['A'][an]-RADII['B'][bn]
                        if (an,bn) in allowed:
                            contacts.append(g)
                            violations.append(max(0,-g-.039))
                        else:
                            violations.append(max(0,-g-.055))
                violations.append(max(0,min(contacts)-.034))
                v=max(violations)
                # Penetration and contacts are hard constraints, not a rule relaxation.
                candidates.append((round(v,6),round(sum(violations),6),
                                   round(abs(extra) + .18*(abs(dx)+abs(dy))+.55*math.dist((dx,dy),FIT_PREV.get('xy',(0,0)))+.03*abs(dz),6),
                                   dx,dy,dz,skin+dz))
    if candidates:
        _,_,_,dx,dy,dz,skin_gap=min(candidates)
        print('TORSO FIT',f,round(skin_gap*100,2),'cm actual vertical skin gap')
        FIT_PREV['xy']=(dx,dy)
        shift(A,dx,dy,dz)
    else:
        raise ValueError(f'No torso skin projection at splash frame {f}')


def floor_leg(side, f, weight):
    """Lower leg and boot onto the mat without rotating the torso into a headstand."""
    heading,lateral=horizontal(f)
    sign=1 if side=='l' else -1
    hip=bone_world(A,'thigh_'+side)
    knee0=bone_world(A,'calf_'+side)
    ankle0=bone_world(A,'foot_'+side)
    tl=(knee0-hip).length
    cl=(ankle0-knee0).length
    knee_z=.16
    ankle_z=.12
    old_thigh=(knee0-hip).normalized()
    old_calf=(ankle0-knee0).normalized()
    old_foot=(bone_world(A,'ball_'+side)-ankle0).normalized()
    for _ in range(3):
        dz=max(-tl*.96,min(tl*.96,knee_z-hip.z))
        horiz=math.sqrt(max(.001,tl*tl-dz*dz))
        want=(-heading*.95+lateral*.23*sign).normalized()*horiz+Vector((0,0,dz))
        direction(A,'thigh_'+side, old_thigh.lerp(want.normalized(),weight))
        knee=bone_world(A,'calf_'+side)
        dz=max(-cl*.96,min(cl*.96,ankle_z-knee.z))
        horiz=math.sqrt(max(.001,cl*cl-dz*dz))
        want=(-heading*.98+lateral*.12*sign).normalized()*horiz+Vector((0,0,dz))
        direction(A,'calf_'+side,old_calf.lerp(want.normalized(),weight))
        direction(A,'foot_'+side,old_foot.lerp((-heading+Vector((0,0,-.08))).normalized(),weight))
        mesh=proxies._mesh_world(BODY['A'])
        low=float(mesh[LOWER[side],2].min())
        if weight < .999 or abs(low-.008)<.004:
            break
        # Lift/lower both targets in small increments, preserving leg lengths.
        knee_z += max(-.04,min(.04,.008-low))
        ankle_z += max(-.04,min(.04,.008-low))


def arm_safe(side, f, ground=True, anchor=None):
    """Choose reachable arm geometry outside B's body, then solve actual skin support."""
    sign=1 if side=='l' else -1
    sh=bone_world(A,'upperarm_'+side)
    el=bone_world(A,'lowerarm_'+side)
    wr=bone_world(A,'hand_'+side)
    length_a=(el-sh).length
    length_b=(wr-el).length
    hand_length=(bone_world(A,'middle_01_'+side)-wr).length
    side_axis=posing.axis(A,'left')*sign
    bcenter=bone_world(B,'pelvis')
    bp={n:(proxies._point(B,p[0]),proxies._point(B,p[1])) for n,p in proxies.PROXIES.items()}
    prev=HAND_PREV.get(side,wr)
    candidates=[]
    zlevels=(.085,.105,.125,.15,.18,.21) if ground else (.30,.38,.46,.54,.62,.70)
    ideal_z=.105 if ground else max(.38,sh.z-.25)
    for z in zlevels:
        reach=math.sqrt(max(0,(length_a+length_b-.003)**2-(sh.z-z)**2))
        if reach<=.008:
            continue
        for frac in (.15,.4,.7,.95):
            for i in range(16):
                phi=math.tau*i/16
                target=Vector((sh.x+reach*frac*math.cos(phi),sh.y+reach*frac*math.sin(phi),z))
                if anchor is not None and (target-Vector(anchor)).length>.38:
                    continue
                to=target-sh
                d=to.length
                dn=to.normalized()
                alpha=math.acos(max(-1,min(1,(length_a*length_a+d*d-length_b*length_b)/(2*length_a*d))))
                for pole in (Vector((1,0,0)),Vector((-1,0,0)),Vector((0,sign,0)),
                             Vector((0,sign,.6)),Vector((0,sign,-.6)),side_axis):
                    plane=pole-dn*pole.dot(dn)
                    if plane.length<1e-5:continue
                    joint=sh+(dn*math.cos(alpha)+plane.normalized()*math.sin(alpha))*length_a
                    outward=target-bcenter;outward.z=.05
                    hdir=outward.normalized()
                    ends=[('upperarm_'+side,sh,joint),('forearm_'+side,joint,target),
                          ('hand_'+side,target,target+hdir*hand_length)]
                    gaps=[rules.seg_seg_dist(a,b,c,d)-RADII['A'][n]-RADII['B'][m]
                          for n,a,b in ends for m,(c,d) in bp.items()]
                    depth=max(0,-min(gaps)-.018)
                    # Maintain arm sidedness, continuity and plausible wrist height.
                    crossing=max(0,-to.dot(side_axis))
                    continuity=(target-prev).length
                    anchor_cost=(target-Vector(anchor)).length if anchor is not None else 0
                    cost=2.2*abs(z-ideal_z)+1.3*continuity+1.3*crossing+2*anchor_cost
                    candidates.append((round(depth,6),round(cost,6),target.copy(),pole.copy(),hdir.copy()))
    if not candidates and ground:
        return arm_safe(side,f,False,None)
    if not candidates:
        # High shoulder can only reach a high wrist; keep arm free rather than
        # falsely force it through B. The support validator still decides.
        return
    # Avoid comparing vectors if scalar keys tie.
    _,_,target,pole,hdir=min(candidates,key=lambda item:item[:2])
    for iteration in range(3):
        common.two_bone(A,'upperarm_'+side,'lowerarm_'+side,'hand_'+side,target,pole)
        direction(A,'hand_'+side,hdir)
        low=float(proxies._mesh_world(BODY['A'])[HAND[side],2].min())
        if not ground or abs(low-.008)<.004:break
        # Height correction keeps the selected horizontal path, so the hand
        # doesn't tunnel toward B. Validate actual posed capsules afterwards.
        target.z += max(-.012,min(.012,.008-low))
    HAND_PREV[side]=bone_world(A,'hand_'+side)


def recovery_path(f):
    # Translation is coupled to visible knee steps. Only a small body shift
    # occurs before the near knee takes weight.
    return common.lerp_table(FIT['recovery_path'],f)


def knee_pose(side, target, weight, support=False):
    hip=bone_world(A,'thigh_'+side)
    old=(bone_world(A,'calf_'+side)-hip).normalized()
    want=(Vector(target)-hip).normalized()
    direction(A,'thigh_'+side,old.lerp(want,weight))
    # The shin trails behind the kneeling thigh, with sole / boot resting.
    old=(bone_world(A,'foot_'+side)-bone_world(A,'calf_'+side)).normalized()
    direction(A,'calf_'+side,old.lerp(Vector((-.95,0,-.10)).normalized(),weight))
    direction(A,'foot_'+side,Vector((-1,0,-.05)))


def support_knee(side,target):
    """Anchor a knee on the actual mat, including skin, before moving the hips."""
    p=Vector(target)
    for _ in range(3):
        hip=bone_world(A,'thigh_'+side)
        knee=bone_world(A,'calf_'+side)
        length=(knee-hip).length
        h=Vector((p.x-hip.x,p.y-hip.y,0))
        if h.length>length*.94:
            h=h.normalized()*length*.94
        # Position the pelvis vertically so the knee can actually reach the
        # fixed target, rather than lowering the entire man after posing.
        want_z=p.z+math.sqrt(max(.001,length*length-h.length*h.length))
        shift(A,0,0,want_z-hip.z)
        hip=bone_world(A,'thigh_'+side)
        direction(A,'thigh_'+side,Vector((hip.x+h.x,hip.y+h.y,p.z))-hip)
        knee=bone_world(A,'calf_'+side)
        calf_length=(bone_world(A,'foot_'+side)-knee).length
        dz=max(-calf_length*.9,min(calf_length*.9,.105-knee.z))
        direction(A,'calf_'+side,Vector((-math.sqrt(max(.001,calf_length*calf_length-dz*dz)),0,dz)))
        direction(A,'foot_'+side,Vector((-1,0,-.04)))
        mesh=proxies._mesh_world(BODY['A'])
        k=[i for i in LOWER[side] if A_OWNER[i]=='calf_'+side and
           (Vector(mesh[i])-knee).length<.15]
        if not k:break
        lowest=float(mesh[k,2].min())
        if abs(lowest-.006)<.005:break
        p.z += max(-.035,min(.035,.006-lowest))


def fixed_boot(side, ball, weight=1):
    sign=1 if side=='l' else -1
    ball=Vector(ball)
    ankle=ball+REST[side]
    target=bone_world(A,'foot_'+side).lerp(ankle,weight)
    common.two_bone(A,'thigh_'+side,'calf_'+side,'foot_'+side,target,Vector((1,.12*sign,0)))
    direction(A,'foot_'+side,Vector((1,0,0)))


def pose_recovery(f,r):
    # Keep the right wrist fixed through the first knee contact; the other
    # palm walks around B before bearing weight. The knees then step one at a
    # time, instead of moving an unsupported horizontal body sideways.
    near_knee=Vector(FIT['near_knee'])
    far_knee=Vector(FIT['far_knee'])
    near_ball=Vector(FIT['near_ball']); near_ball.z=BALL_Z['r']
    far_ball=Vector(FIT['far_ball']); far_ball.z=BALL_Z['l']
    # The near knee lands first and remains planted while the far knee
    # swings clear. Transfer weight to the far knee, then plant the near boot.
    t=ease((f-140)/4)
    rk=ANCHORS['knee_r'].lerp(near_knee,t)
    rk.z += .055*common.pulse(f,142,2)
    t2=ease((f-152)/6)
    lk=ANCHORS['knee_l'].lerp(far_knee,t2)
    lk.z += .18*common.pulse(f,155,3)
    if 144<=f<=156:
        support_knee('r',near_knee)
    elif 158<=f<=166:
        support_knee('l',far_knee)
    if f < 144:
        knee_pose('r',rk,t)
    elif 144<=f<=156:
        pass
    elif f<166:
        rk=near_knee.lerp(Vector((2.82,-.94,.22)),ease((f-156)/10))
        knee_pose('r',rk,1)
        fixed_boot('r',near_ball,ease((f-158)/8))
    else:
        fixed_boot('r',near_ball,1)
    if f <= 152:
        floor_leg('l',f,1)
    elif f < 158:
        knee_pose('l',lk,t2)
    elif f <= 166:
        pass
    elif f < 180:
        # The last supported knee pose supplies the true previous ankle,
        # not the reset rig's default ankle. Swing and rotate the boot in a
        # continuous lifted arc away from B before planting it.
        w=ease((f-166)/14)
        start=ANCHORS['left_step_ankle']
        start_dir=ANCHORS['left_step_direction']
        target=start.lerp(far_ball+REST['l'],w)
        target.z+=.07*math.sin(math.pi*w)
        common.two_bone(A,'thigh_l','calf_l','foot_l',target,Vector((1,.12,0)))
        yaw=math.atan2(start_dir.y,start_dir.x)
        if yaw>0:
            yaw-=math.tau
        pitch=math.atan2(start_dir.z,math.hypot(start_dir.x,start_dir.y))
        yaw*=1-w
        pitch*=1-w
        direction(A,'foot_l',Vector((math.cos(yaw)*math.cos(pitch),math.sin(yaw)*math.cos(pitch),math.sin(pitch))))
    else:
        fixed_boot('l',far_ball,1)
    if f <= 142:
        # Palms support the initial peel until the knee reaches the mat.
        for side in 'lr':
            arm_safe(side,f,True,ANCHORS['hand_'+side])
    elif f < 164:
        # Knees now carry the weight: lift the hands clear before drawing
        # them back to guard. Never sweep a wrist through B while stepping.
        for side in 'lr':
            arm_safe(side,f,False)
    # Preserve exact fixed-foot targets as A rises. Do not globally move
    # planted boots after contact; knee support is fit independently.
    if f < 144:
        rest_on_mat(A,'Body_A')
    elif f < 166:
        rest_on_mat(A,'Body_A',only_if_below=True)
    if f == 166:
        ANCHORS['left_step_ankle']=bone_world(A,'foot_l')
        ANCHORS['left_step_direction']=(bone_world(A,'ball_l')-ANCHORS['left_step_ankle']).normalized()


def pose_a(f,r):
    reset(A)
    if f<=52:
        # Keep the authored torso trajectory rather than folding the entire
        # trunk toward the low rope. Reach through the shoulder/elbow solver.
        # Transition smoothly into the original pad-load stance.
        steady=1-ease((f-7)/14)
        torso=r['A torso']*(1-steady)+60*steady
        root_tilt=torso*max(1-ease((f-12)/10),ease((f-42)/10))
        place(A,0,0,root_tilt)
        for bone,scale in [('spine_01',.4),('spine_02',.35),('spine_03',.25)]:
            bend(A,bone,(torso-root_tilt)*scale)
        pelvis(A,(r['A x'],0,r['A z']*(1-steady)+1.65*steady))
        feet(1.35,f,30*ease((f-47)/5))
        arms(f,r)
        return
    place(A,0,0,r['A torso'])
    turn(A,50*ease((f-88)/16)*(1-ease((f-142)/30)))
    bend(A,'neck_01',-18)
    for s in 'lr':
        bend(A,'thigh_'+s,-r['A hips'])
        bend(A,'calf_'+s,r['A knee '+s])
        bend(A,'foot_'+s,-r['A knee '+s]*.22)
    y=FIT['land_y']*ease((f-52)/48)
    x=r['A x']+.02*ease((f-94)/10)*(1-ease((f-142)/24))
    z=r['A z']
    if f>140:
        x,y,z=recovery_path(f)
        start=ANCHORS['pelvis']
        w=ease((f-140)/12)
        x=start.x*(1-w)+x*w
        y=start.y*(1-w)+y*w
        z=max(z,start.z+.06*ease((f-140)/6)*(1-ease((f-148)/8)))
    pelvis(A,(x,y,z))
    arms(f,r)
    if 104<=f<=140:
        fit_chest(f)
        for side in 'lr':
            floor_leg(side,f,ease((f-106)/10))
        for side in 'lr':
            arm_safe(side,f,ground=True)
        if f==140:
            ANCHORS['pelvis']=bone_world(A,'pelvis')
            for side in 'lr':
                ANCHORS['knee_'+side]=bone_world(A,'calf_'+side)
                ANCHORS['hand_'+side]=bone_world(A,'hand_'+side)
    elif f>140:
        pose_recovery(f,r)
    else:
        if f>=100:
            for side in 'lr':
                arm_safe(side,f,ground=False)
        rest_on_mat(A,'Body_A',.05,only_if_below=True)


keys = []
for out in range(99):
    f = 1 + 2 * out if out < 26 else 2 * out
    r = row(f)
    b = common.record(pose_b, f, r)
    a = common.record(pose_a, f, r)
    key(A, out)
    key(B, out)
    keys.append({'sheet': f, 'frame': out, 'grips': {}, 'order': ['B','A'], 'A': a, 'B': b})
common.write_spec(HERE, SHEET, 'diving', SETUP, canon(keys))
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_mainfile()
