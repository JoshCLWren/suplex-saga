"""Body proportions for the four Suplex Saga builds, taken from the painted 2D wrestlers.

The 2D standing body cells in `assets/sprites/parts/stand.png` (top row) and the standing cells
(32) of `assets/sprites/doll/body_*.webp` agree: lean 522/524 px, average 530/532 px,
heavyweight 530/532 px, giant 591/592 px from neck to feet. The face cell 0 in
`assets/sprites/parts/faces.png` is 351x453 px and the doll face cell is 352x454 px; the game
draws it at HEAD_SCALE 0.31 (x0.88 for giant). The neck anchor widths in the standing cells are
lean 71, average 83, heavyweight 93, giant 75 px. The outer shoulder width at the shoulder line
is 206 px for the average, and the arm centres at chest height are 122.5 px (left) and 96 px
(right) from the torso centre.

Those ratios (against the headless body height) are:
  build        head W   head H   neck   outer shoulders   arm centre
  lean         0.208    0.269    0.136  ~0.389            ~0.206
  average      0.205    0.265    0.157  ~0.389            ~0.206
  heavyweight  0.205    0.265    0.175  ~0.389            ~0.206
  giant        0.162    0.209    0.127  ~0.389            ~0.206

The 3D body's headless height is 1.60 m (the Head bone). The shoulder girdle is widened with a
smooth horizontal scale field around the shoulder joints, and the arm-chain rest bones are moved
to match; this keeps the round deltoid and the sloped trapezius instead of stretching the
shoulder into a flat wing. The head, neck, torso, arms, legs, hands and feet are then scaled with
pose-mode bone scales applied through the armature modifier and the existing skin weights, so
the mesh stays smooth and the legs stay straight. The armature is shared by all four builds.
"""

import math

import bpy
from mathutils import Vector

SHOULDER_SCALE = 0.20
SHOULDER_RADIUS = 0.24

# name, parameters. `scale` is the uniform armature scale (giant is taller).
BUILDS = [
    (
        'lean',
        dict(
            head_scale=1.84,
            neck_scale=1.27,
            arm_scale=1.22,
            forearm_scale=1.15,
            leg_scale=1.42,
            hand_width=1.05,
            hand_length=1.20,
            foot_scale=1.20,
            belly=0.0,
            scales={
                'pelvis': 1.05,
                'spine_01': 1.25,
                'spine_02': 1.00,
                'spine_03': 0.96,
            },
            scale=1.0,
        ),
    ),
    (
        'average',
        dict(
            head_scale=1.81,
            neck_scale=1.60,
            arm_scale=1.25,
            forearm_scale=1.15,
            leg_scale=1.55,
            hand_width=1.08,
            hand_length=1.22,
            foot_scale=1.25,
            belly=0.0,
            scales={
                'pelvis': 1.15,
                'spine_01': 1.40,
                'spine_02': 1.05,
                'spine_03': 1.00,
            },
            scale=1.0,
        ),
    ),
    (
        'heavyweight',
        dict(
            head_scale=1.81,
            neck_scale=1.84,
            arm_scale=1.35,
            forearm_scale=1.15,
            leg_scale=1.65,
            hand_width=1.08,
            hand_length=1.22,
            foot_scale=1.30,
            belly=0.04,
            scales={
                'pelvis': 1.35,
                'spine_01': 1.60,
                'spine_02': 1.25,
                'spine_03': 1.05,
            },
            scale=1.0,
        ),
    ),
    (
        'giant',
        dict(
            head_scale=1.43,
            neck_scale=1.20,
            arm_scale=1.30,
            forearm_scale=1.15,
            leg_scale=1.55,
            hand_width=1.08,
            hand_length=1.22,
            foot_scale=1.25,
            belly=0.03,
            scales={
                'pelvis': 1.25,
                'spine_01': 1.50,
                'spine_02': 1.15,
                'spine_03': 1.02,
            },
            scale=1.08,
        ),
    ),
]

AVERAGE = dict(BUILDS[1][1])

ARM_PREFIXES = ('upperarm_', 'lowerarm_', 'hand_', 'index_', 'middle_', 'pinky_', 'ring_', 'thumb_')
HAND_PREFIXES = ('hand_', 'index_', 'middle_', 'pinky_', 'ring_', 'thumb_')
FINGER_PREFIXES = ('index_', 'middle_', 'pinky_', 'ring_', 'thumb_')
FOOT_BONES = ('foot_', 'ball_', 'ball_leaf_')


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


def scale_shoulders(arm, body, k=SHOULDER_SCALE, radius=SHOULDER_RADIUS):
    """Widen the shoulder girdle smoothly and move the arm-chain rest bones to match."""
    orig = {s: arm.data.bones['upperarm_' + s].head_local.copy() for s in ('l', 'r')}
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones
    for side in ('l', 'r'):
        eb['clavicle_' + side].tail.x *= 1 + k
        for bone in eb:
            if bone.name.endswith('_' + side) and bone.name.startswith(ARM_PREFIXES):
                bone.head.x *= 1 + k
                bone.tail.x *= 1 + k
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
        p.x *= 1 + k * w
        v.co = p
    me.update()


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


def widen_upper_neck(body, k=0.20):
    """Widen the neck under the jaw without touching the chin or the head."""
    me = body.data
    axis_y = 0.02
    for v in me.vertices:
        p = v.co.copy()
        wz = smoothstep((p.z - 1.58) / 0.03) * smoothstep((1.67 - p.z) / 0.03)
        wy = smoothstep((p.y + 0.10) / 0.04)
        wx = smoothstep((0.15 - abs(p.x)) / 0.04)
        w = wz * wy * wx
        if w > 0:
            p.x *= 1 + k * w
            p.y = axis_y + (p.y - axis_y) * (1 + k * w)
            v.co = p
    me.update()


def apply_proportions(arm, body, extras, params):
    """Scale the build with pose-mode bone scales, baked through the armature modifier."""
    clear_pose(arm)
    for bone in arm.data.bones:
        bone.inherit_scale = 'NONE'
    head_scale = params['head_scale']
    neck_scale = params['neck_scale']
    arm_scale = params['arm_scale']
    forearm_scale = params.get('forearm_scale', 1.0)
    leg_scale = params['leg_scale']
    hand_width = params.get('hand_width', 1.0)
    hand_length = params.get('hand_length', 1.0)
    foot_scale = params.get('foot_scale', 1.0)
    belly = params.get('belly', 0.0)
    scales = params.get('scales', {})

    def set_scale(name, sx, sy, sz):
        pb = arm.pose.bones.get(name)
        if pb:
            pb.scale = (sx, sy, sz)

    set_scale('Head', head_scale, head_scale, head_scale)
    set_scale('neck_01', neck_scale, 1.0, neck_scale)
    for name in ('pelvis', 'spine_01', 'spine_02', 'spine_03'):
        s = scales.get(name, 1.0)
        depth = s * (1 + belly) if name in ('pelvis', 'spine_01') else s
        set_scale(name, s, 1.0, depth)
    for side in ('l', 'r'):
        set_scale('upperarm_' + side, arm_scale, 1.0, arm_scale)
        set_scale('lowerarm_' + side, arm_scale * forearm_scale, 1.0, arm_scale * forearm_scale)
        set_scale('hand_' + side, arm_scale * hand_width, hand_length, arm_scale * hand_width)
        for pre in FINGER_PREFIXES:
            for seg in ('01', '02', '03', '04_leaf'):
                set_scale(pre + seg + '_' + side, arm_scale * hand_width, hand_length, arm_scale * hand_width)
        for name in ('thigh_', 'calf_'):
            set_scale(name + side, leg_scale, 1.0, leg_scale)
        for name in FOOT_BONES:
            set_scale(name + side, leg_scale * foot_scale, foot_scale, leg_scale * foot_scale)
    bpy.context.view_layer.update()
    for obj in [body] + extras:
        if obj:
            apply_armature(obj, arm)
    clear_pose(arm)
    widen_upper_neck(body)


def copy_wrestler(arm, body, eyes, brows, name, params, shoulder_scale=SHOULDER_SCALE):
    """Copy the shoulder-widened rig and body, then apply one build's proportions."""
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

    apply_proportions(arm2, body2, extras, params)
    return arm2, body2, extras
