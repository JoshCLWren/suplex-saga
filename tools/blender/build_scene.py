"""Builds tools/blender/wrestlers.blend: two Quaternius wrestlers in Suplex Saga's 16-bit style.

Run: blender -b -P tools/blender/build_scene.py

Every Quaternius animation is baked onto both wrestlers as an action named after the clip, so the
owner or an agent picks one in Blender's Action editor, edits keyframes, and renders with render_move.py.
"""

import json
import math
import os

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SRC = os.path.join(ROOT, 'assets', '3d', 'quaternius')
BODY = os.path.join(SRC, 'body', 'Superhero_Male_FullBody.gltf')
ANIMS = [os.path.join(SRC, 'anims', 'AL_Standard.fbx')]
STYLE = json.load(open(os.path.join(HERE, 'style.json')))
OUT = os.path.join(HERE, 'wrestlers.blend')


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_body():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=BODY)
    new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == 'ARMATURE')
    body = max((o for o in new if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
    for o in new:
        if o.type == 'MESH' and o is not body:
            bpy.data.objects.remove(o, do_unlink=True)
    arm.name, body.name = 'Wrestler_A', 'Body_A'
    return arm, body


def world_rot(obj, pb):
    return (obj.matrix_world @ pb.matrix).to_quaternion()


def bake_actions(arm, fbx_path):
    """Retarget every clip in the file: body world rot = anim(t) * anim(ref)^-1 * body(rest)."""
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
    order = [b for b in arm.data.bones]  # Blender lists parents before children
    names = []
    for clip in clips:
        if clip is ref:
            continue
        name = clip.name.split('|')[-1]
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


def paint_regions(arm, body):
    mw = body.matrix_world
    bone = lambda n: arm.matrix_world @ arm.data.bones[n].head_local
    pv = bone('pelvis')
    zs = [(mw @ v.co).z for v in body.data.vertices]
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
    attr = body.data.attributes.new('region', 'FLOAT', 'POINT')
    bulk = STYLE['bulk'] * H
    for v in body.data.vertices:
        p = mw @ v.co
        z = p.z
        knee = knees['l'] if (p.x > pv.x) == (knees['l'].x > pv.x) else knees['r']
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
        attr.data[v.index].value = r
        k = bulk * (1.0 if z > pv.z + 0.05 * H else 0.65) * (0.7 if r == 3 else 1.0)
        if z < zmin + 0.05 * H and v.normal.z < -0.3:
            k = 0.0  # never push the soles down into the mat
        v.co += v.normal * k


def palette_image(key='ramps'):
    ramps = STYLE[key]
    img = bpy.data.images.new('suplex_palette_' + key, 4, len(ramps), alpha=True)
    px = []
    for row in ramps:
        for c in row:
            px += [c[0] / 255, c[1] / 255, c[2] / 255, 1.0]
    img.pixels = px
    img.pack()
    return img


def toon_material(img, name='SuplexToon'):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    n = nt.nodes.new
    out = n('ShaderNodeOutputMaterial')
    diff = n('ShaderNodeBsdfDiffuse')
    s2r = n('ShaderNodeShaderToRGB')
    bw = n('ShaderNodeRGBToBW')
    ramp = n('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    els = ramp.color_ramp.elements
    stops = [(0.0, 0.125)] + [(t, (k + 0.5) / 4) for k, t in enumerate(STYLE['light_steps'], start=1)]
    els[0].position, els[0].color = stops[0][0], (stops[0][1],) * 3 + (1,)
    els[1].position, els[1].color = stops[1][0], (stops[1][1],) * 3 + (1,)
    for pos, val in stops[2:]:
        e = els.new(pos)
        e.color = (val,) * 3 + (1,)
    attr = n('ShaderNodeAttribute')
    attr.attribute_name = 'region'
    addv = n('ShaderNodeMath')
    addv.operation = 'ADD'
    addv.inputs[1].default_value = 0.5
    divv = n('ShaderNodeMath')
    divv.operation = 'DIVIDE'
    divv.inputs[1].default_value = len(STYLE['ramps'])
    sep = n('ShaderNodeSeparateColor')
    comb = n('ShaderNodeCombineXYZ')
    tex = n('ShaderNodeTexImage')
    tex.image = img
    tex.interpolation = 'Closest'
    tex.extension = 'EXTEND'
    emit = n('ShaderNodeEmission')
    L = nt.links.new
    L(diff.outputs[0], s2r.inputs[0])
    L(s2r.outputs[0], bw.inputs[0])
    L(bw.outputs[0], ramp.inputs[0])
    L(ramp.outputs[0], sep.inputs[0])
    L(sep.outputs[0], comb.inputs[0])
    L(attr.outputs['Fac'], addv.inputs[0])
    L(addv.outputs[0], divv.inputs[0])
    L(divv.outputs[0], comb.inputs[1])
    L(comb.outputs[0], tex.inputs[0])
    L(tex.outputs[0], emit.inputs[0])
    L(emit.outputs[0], out.inputs[0])
    return m


def second_wrestler(arm, body):
    arm2 = arm.copy()
    arm2.data = arm.data
    arm2.name = 'Wrestler_B'
    bpy.context.scene.collection.objects.link(arm2)
    body2 = body.copy()
    body2.name = 'Body_B'
    body2.parent = arm2
    for md in body2.modifiers:
        if md.type == 'ARMATURE':
            md.object = arm2
    bpy.context.scene.collection.objects.link(body2)
    return arm2, body2


def stage(armA, armB):
    sc = bpy.context.scene
    gap = STYLE['gap']
    for a in (armA, armB):
        a.rotation_mode = 'XYZ'
    armA.location, armA.rotation_euler = (-gap / 2, 0, 0), (0, 0, math.radians(90))
    armB.location, armB.rotation_euler = (gap / 2, 0, 0), (0, 0, math.radians(-90))
    cam_data = bpy.data.cameras.new('Cam')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = STYLE['ortho_scale']
    cam = bpy.data.objects.new('Cam', cam_data)
    sc.collection.objects.link(cam)
    yaw, pitch = math.radians(STYLE['cam_yaw']), math.radians(STYLE['cam_pitch'])
    d = 10
    cx, cz = STYLE.get('cam_center', [0.0, 0.9])
    cam.location = (cx + d * math.sin(yaw) * math.cos(pitch), -d * math.cos(yaw) * math.cos(pitch), cz + d * math.sin(pitch))
    cam.rotation_euler = (math.radians(90) - pitch, 0, yaw)
    sc.camera = cam
    sun_d = bpy.data.lights.new('Sun', 'SUN')
    sun_d.energy = 1.0
    sun_d.use_shadow = False
    sun = bpy.data.objects.new('Sun', sun_d)
    sc.collection.objects.link(sun)
    sun.rotation_euler = (-Vector(STYLE['sun_dir'])).to_track_quat('-Z', 'Y').to_euler()
    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.0
    sc.world = world
    r = sc.render
    r.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in r.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'
    r.resolution_x, r.resolution_y = STYLE['res']
    r.film_transparent = True
    r.filter_size = 0.0
    sc.eevee.taa_render_samples = 1
    sc.view_settings.view_transform = 'Standard'
    sc.render.fps = 30


def main():
    clear()
    armA, bodyA = import_body()
    names = []
    for path in ANIMS:
        names += bake_actions(armA, path)
    paint_regions(armA, bodyA)
    mat = toon_material(palette_image())
    bodyA.data.materials.clear()
    bodyA.data.materials.append(mat)
    for o in bpy.data.objects:
        if o.type == 'MESH' and o is not bodyA:
            o.hide_render = True
    armB, bodyB = second_wrestler(armA, bodyA)
    bodyB.material_slots[0].link = 'OBJECT'
    bodyB.material_slots[0].material = toon_material(palette_image('ramps_b'), 'SuplexToon_B')
    stage(armA, armB)
    for a, act in ((armA, 'Punch_Jab'), (armB, 'Idle_Loop')):
        a.animation_data_create()
        a.animation_data.action = bpy.data.actions.get(act)
        if a.animation_data.action and a.animation_data.action.slots:
            a.animation_data.action_slot = a.animation_data.action.slots[0]
    bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)
    print('SAVED', OUT, len(names), 'actions:', ', '.join(sorted(names)))


main()
