"""Small, smooth changes to the original 3D wrestler body.

The original Quaternius body is the base. Only three things change:

1. The neck is widened smoothly from the jaw to the trapezius so it carries the face.
2. The head is scaled up slightly so it is in proportion to the body.
3. The shoulders and upper arms move slightly further out so the biceps clear the pectorals
   in the idle, jab and body-slam poses, and the mesh bulge behind the upper arms is smoothed.

Legs, knees, hands, forearms and waist are not reshaped. The four builds keep the existing
mild `shape_body` variations (bulk, belly, shoulder, height) around that changed base.
"""

import bpy
from mathutils import Vector

NECK_WIDTH = 0.25
NECK_DEPTH = 0.12
NECK_AXIS_Y = 0.02
SHOULDER_OUT = 0.025
SHOULDER_RADIUS = 0.20

# name, head scale, bulk (fraction of body height), belly, shoulder, uniform height scale
BUILDS = [
    ('lean', dict(head_scale=1.16, bulk=-0.005, belly=0.0, shoulder=0.0, scale=1.0)),
    ('average', dict(head_scale=1.18, bulk=0.022, belly=0.0, shoulder=0.0, scale=1.0)),
    ('heavyweight', dict(head_scale=1.20, bulk=0.045, belly=0.02, shoulder=0.0, scale=1.0)),
    ('giant', dict(head_scale=1.20, bulk=0.055, belly=0.025, shoulder=0.02, scale=1.08)),
]

AVERAGE = dict(BUILDS[1][1])

ARM_PREFIXES = ('upperarm_', 'lowerarm_', 'hand_', 'index_', 'middle_', 'pinky_', 'ring_', 'thumb_')
FINGER_PREFIXES = ('index_', 'middle_', 'pinky_', 'ring_', 'thumb_')


def smoothstep(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def arm_bone_names():
    names = {'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r'}
    for pre in FINGER_PREFIXES:
        for side in ('l', 'r'):
            for seg in ('01', '02', '03', '04_leaf'):
                names.add(pre + seg + '_' + side)
    return names


def clear_pose(arm):
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.location = (0, 0, 0)
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()


def apply_armature(obj, arm):
    mod = next(m for m in obj.modifiers if m.type == 'ARMATURE')
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.select_set(False)
    new = obj.modifiers.new('Armature', 'ARMATURE')
    new.object = arm


def widen_neck(body, k=NECK_WIDTH, ky=NECK_DEPTH):
    """Widen the neck smoothly from the jaw to the trapezius, leaving the face and chest alone."""
    me = body.data
    for v in me.vertices:
        p = v.co.copy()
        wz = smoothstep((p.z - 1.50) / 0.06) * smoothstep((1.63 - p.z) / 0.015)
        wx = smoothstep((0.14 - abs(p.x)) / 0.05)
        wy = smoothstep((0.15 - abs(p.y - NECK_AXIS_Y)) / 0.05)
        w = wz * wx * wy
        if w > 0:
            p.x *= 1 + k * w
            p.y = NECK_AXIS_Y + (p.y - NECK_AXIS_Y) * (1 + ky * w)
            v.co = p
    me.update()


def smooth_back_bulge(body, amount=0.025):
    """Smooth the mesh bulge behind each upper arm (the outer back/lat edge)."""
    me = body.data
    for v in me.vertices:
        p = v.co.copy()
        ax = abs(p.x)
        wx = smoothstep((ax - 0.10) / 0.06) * smoothstep((0.24 - ax) / 0.06)
        wz = smoothstep((p.z - 1.24) / 0.06) * smoothstep((1.50 - p.z) / 0.06)
        wy = smoothstep((p.y - 0.06) / 0.06)
        w = wx * wz * wy
        if w > 0:
            p.y -= amount * w
            v.co = p
    me.update()


def move_shoulders(arm, body, delta=SHOULDER_OUT, radius=SHOULDER_RADIUS):
    """Move the shoulder joints and upper arms outward without reshaping the arm."""
    orig = {s: arm.data.bones['upperarm_' + s].head_local.copy() for s in ('l', 'r')}
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones
    for side, sign in (('l', 1), ('r', -1)):
        eb['clavicle_' + side].tail.x += sign * delta
        for bone in eb:
            if bone.name.endswith('_' + side) and bone.name.startswith(ARM_PREFIXES):
                bone.head.x += sign * delta
                bone.tail.x += sign * delta
    bpy.ops.object.mode_set(mode='OBJECT')

    me = body.data
    gname = {g.index: g.name for g in body.vertex_groups}
    arm_names = arm_bone_names()
    for v in me.vertices:
        p = v.co.copy()
        w_arm = sum(g.weight for g in v.groups if gname.get(g.group) in arm_names)
        side = 'l' if p.x >= 0 else 'r'
        d = (p - orig[side]).length
        w_shoulder = smoothstep((radius - d) / radius)
        w = max(w_arm, w_shoulder)
        p.x += (1 if side == 'l' else -1) * delta * w
        v.co = p
    me.update()


def apply_head_scale(arm, body, extras, scale):
    """Scale the head (and eyes/brows) around the head-neck joint."""
    if abs(scale - 1.0) < 1e-6:
        return
    clear_pose(arm)
    pb = arm.pose.bones.get('Head')
    if pb:
        pb.scale = (scale, scale, scale)
    bpy.context.view_layer.update()
    for obj in [body] + extras:
        if obj:
            apply_armature(obj, arm)
    clear_pose(arm)


def shape_match_body(arm, body):
    """Apply the match body proportions to one mesh without moving the clip rig's rest bones."""
    arm.animation_data_clear()
    if body.data.users > 1:
        body.data = body.data.copy()
    widen_neck(body)
    smooth_back_bulge(body)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    saved = {b.name: (b.head.copy(), b.tail.copy()) for b in arm.data.edit_bones}
    bpy.ops.object.mode_set(mode='OBJECT')
    move_shoulders(arm, body)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for b in arm.data.edit_bones:
        b.head, b.tail = saved[b.name]
    bpy.ops.object.mode_set(mode='OBJECT')
    apply_head_scale(arm, body, [], AVERAGE['head_scale'])
    arm.animation_data_clear()


def shape_body(arm, body, bulk, belly=0.0, shoulder=0.0):
    """The original mild build variation: inflate the body smoothly along its normals."""
    bone = lambda n: arm.matrix_world @ arm.data.bones[n].head_local
    pv = bone('pelvis')
    me = body.data
    n = len(me.vertices)
    co = [0.0] * (n * 3)
    no = [0.0] * (n * 3)
    me.vertices.foreach_get('co', co)
    me.vertices.foreach_get('normal', no)
    zs = [co[i * 3 + 2] for i in range(n)]
    zmin, H = min(zs), max(zs) - min(zs)

    def seg(p, a, b):
        ab = b - a
        t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
        return (p - (a + ab * t)).length

    wrists = []
    for s in ('l', 'r'):
        fa, h = bone('lowerarm_' + s), bone('hand_' + s)
        wrists.append((fa.lerp(h, 0.72), h))
    knees = {s: bone('calf_' + s) for s in ('l', 'r')}

    gidx = {g.name: g.index for g in body.vertex_groups}
    head_g = {gidx.get('Head'), gidx.get('neck_01')}
    hand_g = {gidx.get(n) for n in gidx if n.startswith(('hand_', 'index_', 'middle_', 'pinky_', 'ring_', 'thumb_'))}
    foot_g = {gidx.get(n) for n in gidx if n.startswith(('foot_', 'ball_'))}
    factors = [1.0] * n
    for v in me.vertices:
        if sum(g.weight for g in v.groups if g.group in head_g) > 0.5:
            factors[v.index] = 0.0
        elif sum(g.weight for g in v.groups if g.group in foot_g) > 0.5:
            factors[v.index] = 0.5
        elif sum(g.weight for g in v.groups if g.group in hand_g) > 0.5:
            factors[v.index] = 0.5

    for i in range(n):
        x, y, z = co[i * 3], co[i * 3 + 1], co[i * 3 + 2]
        p = Vector((x, y, z))
        knee = knees['l'] if (x > pv.x) == (knees['l'].x > pv.x) else knees['r']
        r = 0
        if z < knee.z - 0.05 * H or abs(z - knee.z) < 0.035 * H:
            r = 3
        elif pv.z - 0.045 * H < z < pv.z + 0.05 * H:
            r = 2
        elif z < pv.z:
            r = 1
        if z > pv.z and min(seg(p, a, b) for a, b in wrists) < 0.045 * H:
            r = 3
        if z < zmin + 0.022 * H:
            r = 4
        k = bulk * H * (1.0 if z > pv.z + 0.05 * H else 0.65) * (0.7 if r == 3 else 1.0) * factors[i]
        if z < zmin + 0.05 * H and no[i * 3 + 2] < -0.3:
            k = 0.0
        if belly and pv.z + 0.02 * H < z < pv.z + 0.22 * H and y < 0.0:
            t = max(0.0, 1.0 - abs(z - (pv.z + 0.10 * H)) / (0.10 * H))
            k += belly * H * t * max(0.0, min(1.0, (-y) / 0.12)) * factors[i]
        if shoulder and z > pv.z + 0.25 * H:
            t = max(0.0, min(1.0, (z - (pv.z + 0.25 * H)) / (0.20 * H)))
            co[i * 3] += (1 if x >= 0 else -1) * shoulder * H * t * 0.5 * factors[i]
        co[i * 3] += no[i * 3] * k
        co[i * 3 + 1] += no[i * 3 + 1] * k
        co[i * 3 + 2] += no[i * 3 + 2] * k
    me.vertices.foreach_set('co', co)
    me.update()


def copy_wrestler(arm, body, eyes, brows, name, params):
    """Copy the changed base rig and body, then apply one build's mild variation and head scale."""
    arm2 = arm.copy()
    arm2.data = arm.data
    arm2.name = 'Wrestler_' + name
    arm2.scale = (params['scale'],) * 3
    arm2.location = (0, 0, 0)
    arm2.rotation_mode = 'XYZ'
    arm2.rotation_euler = (0, 0, 0)
    arm2.animation_data_clear()
    bpy.context.scene.collection.objects.link(arm2)

    body2 = body.copy()
    body2.data = body.data.copy()
    body2.name = 'Body_' + name
    body2.parent = arm2
    body2.matrix_parent_inverse = body.matrix_parent_inverse.copy()
    for md in body2.modifiers:
        if md.type == 'ARMATURE':
            md.object = arm2
    bpy.context.scene.collection.objects.link(body2)

    extras = []
    for src, label in ((eyes, 'Eyes'), (brows, 'Eyebrows')):
        if src is None:
            continue
        o = src.copy()
        o.data = src.data.copy()
        o.name = label + '_' + name
        o.parent = arm2
        o.matrix_parent_inverse = src.matrix_parent_inverse.copy()
        for md in o.modifiers:
            if md.type == 'ARMATURE':
                md.object = arm2
        bpy.context.scene.collection.objects.link(o)
        extras.append(o)

    shape_body(arm2, body2, params['bulk'], params['belly'], params['shoulder'])
    apply_head_scale(arm2, body2, extras, params['head_scale'])
    return arm2, body2, extras
