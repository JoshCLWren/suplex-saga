"""Builds the four Suplex Saga body shapes on one skeleton and renders evidence.

Run: blender -b -P tools/blender/builds.py

The four wrestlers (lean, average, heavyweight, giant) share the same armature data and the same
baked actions. Only the body mesh is reshaped, so every clip plays on every build. The renders are
written to docs/evidence/builds/standing.png and docs/evidence/builds/punch.png.
"""

import math
import os

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SRC = os.path.join(ROOT, 'assets', '3d', 'quaternius')
BODY = os.path.join(SRC, 'body', 'Superhero_Male_FullBody.gltf')
ANIMS = [os.path.join(SRC, 'anims', 'AL_Standard.fbx')]
OUT = os.path.join(ROOT, 'docs', 'evidence', 'builds')

CLIPS = ('Idle_Loop', 'Punch_Jab')
STANDING_FRAME = 0
PUNCH_FRAME = 6
SPACING = 1.25

# name, bulk (fraction of body height), belly, shoulder, uniform height scale
BUILDS = [
    ('lean', -0.005, 0.0, 0.0, 1.0),
    ('average', 0.022, 0.0, 0.0, 1.0),
    ('heavyweight', 0.045, 0.02, 0.0, 1.0),
    ('giant', 0.055, 0.025, 0.02, 1.08),
]


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_body():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=BODY)
    new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == 'ARMATURE')
    body = max((o for o in new if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
    eyes = next((o for o in new if o.type == 'MESH' and o.name.startswith('Eyes')), None)
    brows = next((o for o in new if o.type == 'MESH' and o.name.startswith('Eyebrows')), None)
    for o in list(bpy.data.objects):
        if o.name.startswith('Icosphere'):
            bpy.data.objects.remove(o, do_unlink=True)
    arm.name, body.name = 'Wrestler_A', 'Body_A'
    if eyes:
        eyes.name = 'Eyes_A'
    if brows:
        brows.name = 'Eyebrows_A'
    return arm, body, eyes, brows


def world_rot(obj, pb):
    return (obj.matrix_world @ pb.matrix).to_quaternion()


def bake_actions(arm, fbx_path, only=None):
    """Retarget the needed clips: body world rot = anim(t) * anim(ref)^-1 * body(rest)."""
    before_obj, before_act = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=fbx_path, automatic_bone_orientation=False)
    rig = next(o for o in bpy.data.objects if o not in before_obj and o.type == 'ARMATURE')
    clips = [a for a in bpy.data.actions if a not in before_act]
    ref = next((a for a in clips if a.name.endswith('A_TPose')), None)
    scene = bpy.context.scene
    rig.animation_data_create()
    arm.animation_data_create()

    def set_action(obj, act):
        obj.animation_data.action = act
        if hasattr(obj.animation_data, 'action_slot') and act and act.slots:
            obj.animation_data.action_slot = act.slots[0]

    set_action(rig, ref)
    scene.frame_set(int(ref.frame_range[0]) if ref else 0)
    RA = {pb.name: world_rot(rig, pb) for pb in rig.pose.bones}
    pa0 = (rig.matrix_world @ rig.pose.bones['pelvis'].matrix).to_translation()
    set_action(arm, None)
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix()
    bpy.context.view_layer.update()
    RB = {pb.name: world_rot(arm, pb) for pb in arm.pose.bones}
    pb0 = (arm.matrix_world @ arm.pose.bones['pelvis'].matrix).to_translation()
    h_rig = rig.pose.bones['Head'].head.z * rig.matrix_world.to_scale().z
    h_arm = arm.data.bones['Head'].head_local.z * arm.matrix_world.to_scale().z
    scale = h_arm / h_rig if h_rig else 1.0
    aw_inv = arm.matrix_world.inverted()
    order = [b for b in arm.data.bones]
    names = []
    for clip in clips:
        if clip is ref:
            continue
        name = clip.name.split('|')[-1]
        if only and name not in only:
            continue
        set_action(rig, clip)
        f0, f1 = int(clip.frame_range[0]), int(clip.frame_range[1])
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        set_action(arm, act)
        for f in range(f0, f1 + 1):
            scene.frame_set(f)
            M = {}
            for b in order:
                pb = arm.pose.bones[b.name]
                src = rig.pose.bones.get(b.name)
                rest = b.matrix_local
                if b.parent:
                    chain = M[b.parent.name] @ b.parent.matrix_local.inverted() @ rest
                else:
                    chain = rest.copy()
                head = chain.to_translation()
                if src is None:
                    M[b.name] = chain
                else:
                    w = world_rot(rig, src) @ RA[b.name].inverted() @ RB[b.name]
                    rot = (aw_inv.to_quaternion() @ w).to_matrix().to_4x4()
                    if b.name == 'pelvis':
                        pw = (rig.matrix_world @ src.matrix).to_translation()
                        head = aw_inv @ (pb0 + (pw - pa0) * scale)
                    M[b.name] = Matrix.Translation(head) @ rot
                basis = chain.inverted() @ M[b.name]
                pb.rotation_mode = 'QUATERNION'
                pb.rotation_quaternion = basis.to_quaternion()
                pb.keyframe_insert('rotation_quaternion', frame=f - f0)
                if b.name == 'pelvis':
                    pb.location = basis.to_translation()
                    pb.keyframe_insert('location', frame=f - f0)
        names.append(name)
    set_action(arm, None)
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix()
    for o in [o for o in bpy.data.objects if o not in before_obj]:
        bpy.data.objects.remove(o, do_unlink=True)
    for a in clips:
        bpy.data.actions.remove(a)
    return names


def shape_body(arm, body, bulk, belly=0.0, shoulder=0.0):
    """Reshape the body mesh around the same bones; the armature and weights are untouched."""
    mw = body.matrix_world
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


def copy_wrestler(arm, body, eyes, brows, name, scale=1.0):
    arm2 = arm.copy()
    arm2.data = arm.data
    arm2.name = 'Wrestler_' + name
    arm2.scale = (scale, scale, scale)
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
        o.name = label + '_' + name
        o.parent = arm2
        o.matrix_parent_inverse = src.matrix_parent_inverse.copy()
        for md in o.modifiers:
            if md.type == 'ARMATURE':
                md.object = arm2
        bpy.context.scene.collection.objects.link(o)
        extras.append(o)
    return arm2, body2, extras


def set_action(obj, name):
    act = bpy.data.actions.get(name)
    obj.animation_data_create()
    obj.animation_data.action = act
    if act and act.slots:
        obj.animation_data.action_slot = act.slots[0]


def label(text, x, z, size=0.12):
    cu = bpy.data.curves.new('Label_' + text, 'FONT')
    cu.body = text
    cu.align_x = 'CENTER'
    cu.align_y = 'CENTER'
    cu.size = size
    ob = bpy.data.objects.new('Label_' + text, cu)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = (x, -0.8, z)
    ob.rotation_euler = (math.radians(90), 0, 0)
    m = bpy.data.materials.get('LabelMat') or bpy.data.materials.new('LabelMat')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs[0].default_value = (1.0, 0.82, 0.2, 1)
    em.inputs[1].default_value = 1.0
    nt.links.new(em.outputs[0], out.inputs[0])
    cu.materials.append(m)
    return ob


def setup_scene():
    sc = bpy.context.scene
    cam_data = bpy.data.cameras.new('Cam')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 5.4
    cam = bpy.data.objects.new('Cam', cam_data)
    sc.collection.objects.link(cam)
    cam.location = (0, -10, 0.95)
    cam.rotation_euler = (math.radians(90), 0, 0)
    sc.camera = cam
    for name, rot, energy in (
        ('Key', (math.radians(55), 0, math.radians(25)), 3.2),
        ('Fill', (math.radians(65), 0, math.radians(-110)), 1.1),
    ):
        sun_d = bpy.data.lights.new(name, 'SUN')
        sun_d.energy = energy
        sun_d.use_shadow = False
        sun = bpy.data.objects.new(name, sun_d)
        sc.collection.objects.link(sun)
        sun.rotation_euler = rot
    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.02, 0.03, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.55
    sc.world = world
    r = sc.render
    r.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in r.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'
    r.resolution_x, r.resolution_y = 1200, 600
    r.film_transparent = False
    r.filter_size = 0.0
    sc.eevee.taa_render_samples = 1
    sc.view_settings.view_transform = 'Standard'
    sc.render.fps = 30


def pose_row(arms, action, frame):
    for i, arm in enumerate(arms):
        arm.rotation_mode = 'XYZ'
        arm.location = ((i - (len(arms) - 1) / 2) * SPACING, 0, 0)
        arm.rotation_euler = (0, 0, 0)
        set_action(arm, action)
    bpy.context.scene.frame_set(frame)


def render_to(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    clear()
    arm, body, eyes, brows = import_body()
    names = bake_actions(arm, ANIMS[0], set(CLIPS))
    print('ACTIONS', names, flush=True)

    arms, bodies, extras = [], [], []
    for name, bulk, belly, shoulder, scale in BUILDS:
        a, b, ex = copy_wrestler(arm, body, eyes, brows, name, scale)
        shape_body(a, b, bulk, belly, shoulder)
        arms.append(a)
        bodies.append(b)
        extras.extend(ex)
        zs = [v.co.z for v in b.data.vertices]
        print('BUILD', name, 'height', round((max(zs) - min(zs)) * scale, 3), 'armature', a.data.name, flush=True)

    for o in [arm, body, eyes, brows]:
        if o:
            o.hide_render = True
    for o in bpy.data.objects:
        if o.type == 'MESH' and o not in bodies and o not in extras:
            o.hide_render = True

    setup_scene()
    for i, (name, *_rest) in enumerate(BUILDS):
        label(name, (i - (len(BUILDS) - 1) / 2) * SPACING, -0.18)

    pose_row(arms, 'Idle_Loop', STANDING_FRAME)
    render_to(os.path.join(OUT, 'standing.png'))
    pose_row(arms, 'Punch_Jab', PUNCH_FRAME)
    render_to(os.path.join(OUT, 'punch.png'))
    print('WROTE', OUT, flush=True)


if __name__ == '__main__':
    main()
