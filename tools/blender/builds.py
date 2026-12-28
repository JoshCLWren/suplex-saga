"""Builds the four Suplex Saga body shapes on one skeleton and renders evidence.

Run: blender -b -P tools/blender/builds.py

The four wrestlers (lean, average, heavyweight, giant) share the same armature data and the same
baked actions. The shoulder girdle is widened with a smooth horizontal scale field around the
shoulder joints (and the arm-chain rest bones are moved to match), then the head, neck, torso,
arms, legs, hands and feet are scaled with pose-mode bone scales applied through the armature
modifier and the existing skin weights. The proportions come from the painted 2D wrestlers; see
tools/blender/proportions.py for the measurements.

The script renders:
  docs/evidence/builds/standing.png   the four builds in the idle stance
  docs/evidence/builds/punch.png      the four builds in the jab
  docs/evidence/builds/check_idle.png every build, idle, front/side/three-quarter
  docs/evidence/builds/check_jab.png  every build, jab, front/side/three-quarter
  docs/evidence/builds/check_slam.png every build, body slam, front/side/three-quarter
  docs/evidence/builds/body_slam.png  every build in the body slam carry pose
  docs/evidence/builds/proportions.png the painted 3D wrestler next to the painted 2D wrestler
  /mnt/extra/josh/code/suplex-saga-art/proportions.png  the same comparison sheet

The contact sheets and the comparison sheet are composed by scripts/proportions-sheet.py.
"""

import json
import math
import os
import shutil
import subprocess
import sys

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import movespec  # noqa: E402
import posing  # noqa: E402
import proportions  # noqa: E402

SRC = os.path.join(ROOT, 'assets', '3d', 'quaternius')
BODY = os.path.join(SRC, 'body', 'Superhero_Male_FullBody.gltf')
ANIMS = [os.path.join(SRC, 'anims', 'AL_Standard.fbx')]
OUT = os.path.join(ROOT, 'docs', 'evidence', 'builds')
RAW = os.path.join(OUT, 'raw')
PAINTED = '/mnt/extra/josh/code/suplex-saga-art/wrestler_paint_test.glb'
ART = '/mnt/extra/josh/code/suplex-saga-art'
SHEET_SCRIPT = os.path.join(ROOT, 'scripts', 'proportions-sheet.py')

CLIPS = ('Idle_Loop', 'Punch_Jab')
STANDING_FRAME = 0
PUNCH_FRAME = 6
SLAM_FRAME = 23
SPACING = 1.25
VIEWS = (
    ('front', (0, -6, 1.05), (0, 0, 1.05)),
    ('side', (6, 0, 1.05), (0, 0, 1.05)),
    ('threeq', (4.2, -4.2, 1.2), (0, 0, 1.05)),
)
SLAM_VIEWS = (
    ('front', (0, -6, 1.1), (0, 0, 1.1)),
    ('side', (6, 0, 1.1), (0, 0, 1.1)),
    ('threeq', (4.2, -4.2, 1.3), (0, 0, 1.1)),
)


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
    arm.name, body.name = 'SourceArm', 'SourceBody'
    if eyes:
        eyes.name = 'SourceEyes'
    if brows:
        brows.name = 'SourceBrows'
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
    return cam


def look(cam, target):
    d = Vector(target) - cam.location
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def set_camera(cam, loc, target, ortho, res):
    cam.data.ortho_scale = ortho
    cam.location = loc
    look(cam, target)
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = res


def render_to(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def pose_row(arms, action, frame):
    for i, arm in enumerate(arms):
        arm.rotation_mode = 'XYZ'
        arm.location = ((i - (len(arms) - 1) / 2) * SPACING, 0, 0)
        arm.rotation_euler = (0, 0, 0)
        set_action(arm, action)
    bpy.context.scene.frame_set(frame)


def measure_build(arm, body, params):
    """Measure the shaped build in its idle pose, in world metres."""
    import numpy as np

    scale = params['scale']
    set_action(arm, 'Idle_Loop')
    bpy.context.scene.frame_set(STANDING_FRAME)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(dg)
    pme = ev.to_mesh()
    pts = np.array([(ev.matrix_world @ v.co)[:] for v in pme.vertices])
    me = body.data
    gname = {g.index: g.name for g in body.vertex_groups}

    def group_ids(names, thresh=0.5):
        out = []
        for v in me.vertices:
            w = sum(g.weight for g in v.groups if gname.get(g.group) in names)
            if w > thresh:
                out.append(v.index)
        return out

    head_ids = group_ids({'Head'})
    arm_names = {'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r'}
    for pre in ('index_', 'middle_', 'pinky_', 'ring_', 'thumb_'):
        for side in ('l', 'r'):
            for seg in ('01', '02', '03', '04_leaf'):
                arm_names.add(pre + seg + '_' + side)
    arm_ids = set(group_ids(arm_names))
    torso_ids = set(group_ids({'spine_01', 'spine_02', 'spine_03', 'pelvis', 'clavicle_l', 'clavicle_r'}))
    all_idx = np.arange(len(pts))
    arm_mask = np.isin(all_idx, list(arm_ids))

    rest_co = np.array([v.co[:] for v in me.vertices])
    head_w = float(rest_co[head_ids, 0].max() - rest_co[head_ids, 0].min()) * scale
    head_h = float(rest_co[head_ids, 2].max() - rest_co[head_ids, 2].min()) * scale
    headless_local = float(arm.data.bones['Head'].head_local.z)
    headless_h = headless_local * scale
    neck_local = float(arm.data.bones['neck_01'].head_local.z) + 0.06
    sl = np.abs(rest_co[:, 2] - neck_local) < 0.012
    neck_w = float(rest_co[sl, 0].max() - rest_co[sl, 0].min()) * scale if sl.any() else 0.0

    body_w = []
    for local_z in (1.30, 1.20, 1.10, 1.05, 0.95, 0.89, 0.81, 0.73):
        z = local_z * scale
        slz = (np.abs(pts[:, 2] - z) < 0.02 * scale) & (~arm_mask)
        body_w.append(round(float(pts[slz, 0].max() - pts[slz, 0].min()), 3) if slz.any() else 0.0)
    outer_w = []
    for local_z in (1.42, 1.30, 1.05):
        z = local_z * scale
        slz = np.abs(pts[:, 2] - z) < 0.02 * scale
        outer_w.append(round(float(pts[slz, 0].max() - pts[slz, 0].min()), 3) if slz.any() else 0.0)

    slz = np.abs(pts[:, 2] - 1.05 * scale) < 0.02 * scale
    a = pts[slz & arm_mask, 0]
    arm_center = round(float((a[a > 0].min() + a[a > 0].max()) / 2), 3) if (a > 0).any() else 0.0

    shoulder = arm.matrix_world @ arm.pose.bones['upperarm_l'].head
    shoulder_z = float(shoulder.z)
    A = pts[list(arm_ids)]
    T = pts[list(torso_ids)]
    A = A[A[:, 2] < shoulder_z - 0.08 * scale]
    T = T[(T[:, 2] > shoulder_z - 0.35 * scale) & (T[:, 2] < shoulder_z - 0.10 * scale)]
    if len(A) > 2000:
        A = A[::2]
    if len(T) > 2000:
        T = T[::2]
    gap = float(np.sqrt(((A[:, None, :] - T[None, :, :]) ** 2).sum(2)).min()) if len(A) and len(T) else 0.0
    low = (pts[:, 2] > 1.10 * scale) & (pts[:, 2] < 1.30 * scale)
    A2 = pts[list(arm_ids)]
    A2 = A2[low[list(arm_ids)]]
    A2 = A2[np.linalg.norm(A2 - np.array(shoulder), axis=1) > 0.12 * scale]
    T2 = pts[list(torso_ids)]
    T2 = T2[low[list(torso_ids)]]
    if len(A2) > 2000:
        A2 = A2[::2]
    if len(T2) > 2000:
        T2 = T2[::2]
    gap_low = float(np.sqrt(((A2[:, None, :] - T2[None, :, :]) ** 2).sum(2)).min()) if len(A2) and len(T2) else 0.0
    ev.to_mesh_clear()

    shoulder_joint_distance = 2 * abs(arm.data.bones['upperarm_l'].head_local.x) * scale
    return {
        'head_w': round(head_w, 3),
        'head_h': round(head_h, 3),
        'neck_w': round(neck_w, 3),
        'headless_h': round(headless_h, 3),
        'height': round(float(pts[:, 2].max() - pts[:, 2].min()), 3),
        'body_w': body_w,
        'outer_w': outer_w,
        'arm_center': arm_center,
        'gap': round(gap, 3),
        'gap_low': round(gap_low, 3),
        'shoulder_joint_distance': round(shoulder_joint_distance, 3),
        'head_w_ratio': round(head_w / headless_h, 3),
        'head_h_ratio': round(head_h / headless_h, 3),
        'neck_ratio': round(neck_w / headless_h, 3),
        'outer_shoulder_ratio': round(outer_w[0] / headless_h, 3),
        'arm_centre_ratio': round(arm_center / headless_h, 3),
        'shoulder_ratio': round(shoulder_joint_distance / headless_h, 3),
        'gap_ratio': round(gap / headless_h, 3),
        'gap_low_ratio': round(gap_low / headless_h, 3),
    }


def measure_painted(arm, body):
    """Measure the painted wrestler in its standing pose, in world metres."""
    import numpy as np

    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(dg)
    pme = ev.to_mesh()
    pts = np.array([(ev.matrix_world @ v.co)[:] for v in pme.vertices])
    me = body.data
    gname = {g.index: g.name for g in body.vertex_groups}

    def group_ids(names, thresh=0.5):
        out = []
        for v in me.vertices:
            w = sum(g.weight for g in v.groups if gname.get(g.group) in names)
            if w > thresh:
                out.append(v.index)
        return out

    head_ids = group_ids({'Head'})
    arm_names = {'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r'}
    for pre in ('index_', 'middle_', 'pinky_', 'ring_', 'thumb_'):
        for side in ('l', 'r'):
            for seg in ('01', '02', '03', '04_leaf'):
                arm_names.add(pre + seg + '_' + side)
    arm_ids = set(group_ids(arm_names))
    all_idx = np.arange(len(pts))
    arm_mask = np.isin(all_idx, list(arm_ids))
    rest_co = np.array([v.co[:] for v in me.vertices])
    scale = arm.matrix_world.to_scale().z
    head_w = float(rest_co[head_ids, 0].max() - rest_co[head_ids, 0].min()) * scale
    head_h = float(rest_co[head_ids, 2].max() - rest_co[head_ids, 2].min()) * scale
    headless_h = float(arm.data.bones['Head'].head_local.z) * scale
    neck_local = float(arm.data.bones['neck_01'].head_local.z) + 0.06
    sl = np.abs(rest_co[:, 2] - neck_local) < 0.012
    neck_w = float(rest_co[sl, 0].max() - rest_co[sl, 0].min()) * scale if sl.any() else 0.0
    slz = np.abs(pts[:, 2] - 1.42 * scale) < 0.02 * scale
    outer_w = float(pts[slz, 0].max() - pts[slz, 0].min()) if slz.any() else 0.0
    slz = np.abs(pts[:, 2] - 1.05 * scale) < 0.02 * scale
    a = pts[slz & arm_mask, 0]
    arm_center = float((a[a > 0].min() + a[a > 0].max()) / 2) if (a > 0).any() else 0.0
    ev.to_mesh_clear()
    return {
        'head_w_ratio': round(head_w / headless_h, 3),
        'head_h_ratio': round(head_h / headless_h, 3),
        'neck_ratio': round(neck_w / headless_h, 3),
        'outer_shoulder_ratio': round(outer_w / headless_h, 3),
        'arm_centre_ratio': round(arm_center / headless_h, 3),
    }


def render_checks(cam, arms, bodies, extras):
    for i, (name, _params) in enumerate(proportions.BUILDS):
        arm = arms[i]
        for j, other in enumerate(arms):
            other.hide_render = j != i
        for o in bodies + extras:
            o.hide_render = not o.name.endswith('_' + name)
        arm.location = (0, 0, 0)
        arm.rotation_mode = 'XYZ'
        arm.rotation_euler = (0, 0, 0)
        for action, frame, prefix in (('Idle_Loop', STANDING_FRAME, 'idle'), ('Punch_Jab', PUNCH_FRAME, 'jab')):
            set_action(arm, action)
            bpy.context.scene.frame_set(frame)
            for view, loc, target in VIEWS:
                set_camera(cam, loc, target, 2.6, (600, 700))
                render_to(os.path.join(RAW, f'{prefix}_{name}_{view}.png'))
        print('CHECK', name, flush=True)


def remove_object(name):
    ob = bpy.data.objects.get(name)
    if ob:
        bpy.data.objects.remove(ob, do_unlink=True)


def render_body_slam(cam, source_arm, source_body, source_eyes, source_brows):
    for arm in bpy.data.objects:
        if arm.type == 'ARMATURE' and arm.name.startswith('Wrestler_'):
            arm.hide_render = True
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.name.startswith(('Body_', 'Eyes_', 'Eyebrows_')):
            o.hide_render = True
    spec = movespec.load('moves/body_slam.json')
    for name, params in proportions.BUILDS:
        arm_a, body_a, extras_a = proportions.copy_wrestler(
            source_arm, source_body, source_eyes, source_brows, 'A', params
        )
        arm_b, body_b, extras_b = proportions.copy_wrestler(
            source_arm, source_body, source_eyes, source_brows, 'B', proportions.AVERAGE
        )
        for ob in [arm_a, body_a, arm_b, body_b] + extras_a + extras_b:
            ob.hide_render = False
        set_camera(cam, SLAM_VIEWS[0][1], SLAM_VIEWS[0][2], 3.6, (600, 700))
        movespec.build(spec)
        bpy.context.scene.frame_set(SLAM_FRAME)
        for view, loc, target in SLAM_VIEWS:
            set_camera(cam, loc, target, 3.6, (600, 700))
            render_to(os.path.join(RAW, f'slam_{name}_{view}.png'))
        print('SLAM', name, flush=True)
        for ob in [arm_a, body_a, arm_b, body_b] + extras_a + extras_b:
            bpy.data.objects.remove(ob, do_unlink=True)
        for target in ('B_upper_back', 'B_far_thigh', 'A_left_shoulder', 'back_elbow', 'scoop_elbow'):
            remove_object(target)
        for action in ('BodySlam_A', 'BodySlam_B'):
            act = bpy.data.actions.get(action)
            if act:
                bpy.data.actions.remove(act)


def render_painted(cam):
    for o in bpy.data.objects:
        if o.type in ('ARMATURE', 'MESH'):
            o.hide_render = True
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=PAINTED)
    new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == 'ARMATURE')
    body = max((o for o in new if o.type == 'MESH' and o.name != 'Eyes'), key=lambda o: len(o.data.vertices))
    eyes = next((o for o in new if o.type == 'MESH' and o.name.startswith('Eyes')), None)
    for o in list(new):
        if o.name.startswith('Icosphere'):
            bpy.data.objects.remove(o, do_unlink=True)
    proportions.scale_shoulders(arm, body)
    proportions.apply_proportions(arm, body, [eyes] if eyes else [], proportions.AVERAGE)
    arm.animation_data_clear()
    proportions.clear_pose(arm)
    posing.relax_arms(arm)
    painted_measure = measure_painted(arm, body)
    print('PAINTED', json.dumps(painted_measure), flush=True)
    bpy.context.scene.render.film_transparent = True
    set_camera(cam, (-2.6, -5.4, 1.15), (0, 0, 1.05), 2.6, (800, 900))
    render_to(os.path.join(RAW, 'painted_wrestler.png'))
    set_camera(cam, (0, -6, 1.05), (0, 0, 1.05), 2.6, (800, 900))
    render_to(os.path.join(RAW, 'painted_front.png'))
    bpy.context.scene.render.film_transparent = False
    return [arm, body] + ([eyes] if eyes else []), painted_measure


def main():
    os.makedirs(RAW, exist_ok=True)
    clear()
    arm, body, eyes, brows = import_body()
    proportions.scale_shoulders(arm, body)
    names = bake_actions(arm, ANIMS[0], set(CLIPS))
    print('ACTIONS', names, 'SHOULDER_SCALE', proportions.SHOULDER_SCALE, flush=True)

    arms, bodies, extras = [], [], []
    measurements = {}
    for name, params in proportions.BUILDS:
        a, b, ex = proportions.copy_wrestler(arm, body, eyes, brows, name, params)
        arms.append(a)
        bodies.append(b)
        extras.extend(ex)
        measurements[name] = measure_build(a, b, params)
        print('BUILD', name, json.dumps(measurements[name]), flush=True)
    with open(os.path.join(RAW, 'measurements.json'), 'w') as f:
        json.dump(measurements, f, indent=2)

    for o in [arm, body, eyes, brows]:
        if o:
            o.hide_render = True
    for o in bpy.data.objects:
        if o.type == 'MESH' and o not in bodies and o not in extras:
            o.hide_render = True

    cam = setup_scene()
    render_checks(cam, arms, bodies, extras)
    render_body_slam(cam, arm, body, eyes, brows)
    painted_objects, painted_measure = render_painted(cam)
    measurements['painted'] = painted_measure
    with open(os.path.join(RAW, 'measurements.json'), 'w') as f:
        json.dump(measurements, f, indent=2)

    for o in bpy.data.objects:
        if o.type in ('ARMATURE', 'MESH') and o.name.startswith(('Wrestler_', 'Body_', 'Eyes_', 'Eyebrows_')):
            o.hide_render = False
    for o in painted_objects:
        o.hide_render = True
    bpy.context.scene.render.film_transparent = False
    set_camera(cam, (0, -10, 0.95), (0, 0, 0.95), 5.4, (1200, 600))
    cam.rotation_euler = (math.radians(90), 0, 0)
    for i, (name, _params) in enumerate(proportions.BUILDS):
        label(name, (i - (len(proportions.BUILDS) - 1) / 2) * SPACING, -0.18)
    pose_row(arms, 'Idle_Loop', STANDING_FRAME)
    render_to(os.path.join(OUT, 'standing.png'))
    pose_row(arms, 'Punch_Jab', PUNCH_FRAME)
    render_to(os.path.join(OUT, 'punch.png'))
    print('WROTE', OUT, flush=True)

    uv = shutil.which('uv')
    cmd = [uv, 'run', SHEET_SCRIPT, RAW, OUT, ART] if uv else [shutil.which('python3') or sys.executable, SHEET_SCRIPT, RAW, OUT, ART]
    subprocess.run(cmd, check=True)
    if not os.environ.get('KEEP_RAW'):
        shutil.rmtree(RAW, ignore_errors=True)


if __name__ == '__main__':
    main()
