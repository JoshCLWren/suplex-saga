"""Exports the rigged wrestler and the built move clips as one glTF for the live 3D match.

Run: blender -b tools/blender/wrestlers.blend -P tools/blender/export_gltf.py [-- [move ...]]

Writes assets/3d/match/wrestler.glb. The mesh carries its body region in the second UV set so the
browser can paint skin, gear and boots from each wrestler's look. Built move actions are renamed
<move_id>_A and <move_id>_B so the game can look them up by move id.
"""

import json
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'assets', '3d', 'match', 'wrestler.glb')

sys.path.insert(0, HERE)
import movespec  # noqa: E402
import proportions  # noqa: E402

KEEP = {
    'Idle_Loop', 'Punch_Jab', 'Hit_Head', 'Hit_Chest', 'Death01', 'Jump_Land', 'Jump_Start',
    'Jump_Loop', 'Roll', 'Sitting_Enter', 'Sitting_Exit', 'Pistol_Shoot',
}

# Body regions written to the second UV set.
SKIN, TORSO, TRUNKS, LEGS, BOOTS = 0, 1, 2, 3, 4


def built_moves():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if argv:
        return argv
    out = []
    for name in sorted(os.listdir(os.path.join(HERE, 'moves'))):
        if not name.endswith('.json') or name.endswith('.sheet.json') or name.endswith('.rules.json'):
            continue
        out.append(name[:-5])
    return out


def _action_fcurves(action):
    """Every fcurve in an action, whether legacy or layered (Blender 4.4+ slots)."""
    bags = []
    for layer in getattr(action, 'layers', []):
        for strip in layer.strips:
            for bag in getattr(strip, 'channelbags', []):
                bags.append(bag)
    if not bags and hasattr(action, 'fcurves'):
        bags.append(action)
    return [fc for bag in bags for fc in bag.fcurves], bags


def _set_action(ob, act):
    ob.animation_data_create()
    ob.animation_data.action = act
    if act.slots:
        ob.animation_data.action_slot = act.slots[0]


def _clear_pose_fcurves(action):
    fcurves, bags = _action_fcurves(action)
    for fc in fcurves:
        if fc.data_path.startswith('pose.bones['):
            for bag in bags:
                try:
                    bag.fcurves.remove(fc)
                except (RuntimeError, ReferenceError):
                    pass


def _pose_basis(bone, matrix, parent_matrix):
    if bone.parent:
        return bone.convert_local_to_pose(
            matrix, bone.matrix_local,
            parent_matrix=parent_matrix, parent_matrix_local=bone.parent.matrix_local,
            invert=True)
    return bone.convert_local_to_pose(matrix, bone.matrix_local, invert=True)


def bake_constraints(men):
    """Bake every pose constraint (the IK grips) into the current action on every frame.

    glTF clips store only pose channels, so an IK grip that is not baked is lost in the export.
    """
    plans = {}
    for ob in men:
        act = ob.animation_data.action if ob.animation_data else None
        if not act:
            continue
        start, end = (int(round(v)) for v in act.frame_range)
        plans[ob.name] = (act, range(start, end + 1))
    if not plans:
        return
    frames = sorted(set().union(*(set(r) for _act, r in plans.values())))
    samples = {name: {} for name in plans}
    for f in frames:
        bpy.context.scene.frame_set(f)
        bpy.context.view_layer.update()
        depsgraph = bpy.context.evaluated_depsgraph_get()
        for ob in men:
            if ob.name not in plans or f not in plans[ob.name][1]:
                continue
            ev = ob.evaluated_get(depsgraph)
            samples[ob.name][f] = {pb.name: ev.pose.bones[pb.name].matrix.copy() for pb in ob.pose.bones}
    for ob in men:
        for pb in ob.pose.bones:
            for c in list(pb.constraints):
                pb.constraints.remove(c)
    for ob in men:
        if ob.name not in plans:
            continue
        act, frames = plans[ob.name]
        _clear_pose_fcurves(act)
        _set_action(ob, act)
        last_q = {}
        for f in frames:
            bpy.context.scene.frame_set(f)
            bpy.context.view_layer.update()
            mats = samples[ob.name][f]
            for pb in ob.pose.bones:
                pb.rotation_mode = 'QUATERNION'
                parent = mats[pb.parent.name] if pb.parent else None
                pb.matrix_basis = _pose_basis(pb.bone, mats[pb.name], parent)
                q = pb.rotation_quaternion.copy()
                prev = last_q.get(pb.name)
                if prev is not None and prev.dot(q) < 0:
                    pb.rotation_quaternion = -q
                last_q[pb.name] = pb.rotation_quaternion.copy()
            for pb in ob.pose.bones:
                pb.keyframe_insert('rotation_quaternion', frame=f)
                pb.keyframe_insert('location', frame=f)


def build_clips(ids):
    """Build every move spec into the scene and return {game_move_id: [action names]}."""
    clip_names = []
    men = [bpy.data.objects['Wrestler_A'], bpy.data.objects['Wrestler_B']]
    for move_id in ids:
        spec = movespec.load(os.path.join(HERE, 'moves', move_id + '.json'))
        movespec.build(spec)
        bake_constraints(men)
        for side in 'AB':
            name = spec['actions'][side]
            act = bpy.data.actions.get(name)
            if not act:
                print('MISSING ACTION', name)
                continue
            new_name = f'{move_id}_{side}'
            act.name = new_name
            clip_names.append(new_name)
    return clip_names


def prune_actions(clip_names):
    keep = set(KEEP) | set(clip_names)
    for act in list(bpy.data.actions):
        if act.name not in keep:
            bpy.data.actions.remove(act)
    # Rename nothing else: the game looks up Idle_Loop and <move_id>_A / _B by name.
    return sorted(a.name for a in bpy.data.actions)


def segment_distance(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length


def paint_regions():
    arm = bpy.data.objects['Wrestler_A']
    body = bpy.data.objects['Body_A']
    mw = body.matrix_world
    bone = lambda n: arm.matrix_world @ arm.data.bones[n].head_local
    pelvis = bone('pelvis')
    head = bone('Head')
    up = (head - pelvis).normalized()
    t = lambda p: (p - pelvis).dot(up)
    t_head = t(head)
    t_neck = t(bone('neck_01'))
    t_knee = t(bone('calf_l'))
    t_ankle = t(bone('foot_l'))
    t_ball = t(bone('ball_l'))
    t_thigh = t(bone('thigh_l'))
    arm_segments = []
    for side in ('l', 'r'):
        arm_segments.append((bone('upperarm_' + side), bone('lowerarm_' + side)))
        arm_segments.append((bone('lowerarm_' + side), bone('hand_' + side)))
    arm_len = (bone('hand_l') - bone('upperarm_l')).length
    arm_radius = max(0.055, arm_len * 0.16)
    uv2 = body.data.uv_layers.get('UVMap.001') or body.data.uv_layers.new(name='UVMap.001')
    verts = body.data.vertices
    ids = [0] * len(verts)
    for v in verts:
        p = mw @ v.co
        tv = t(p)
        if any(segment_distance(p, a, b) < arm_radius for a, b in arm_segments) and abs(tv) < t_neck:
            region = SKIN
        elif tv > t_neck + (t_head - t_neck) * 0.28:
            region = SKIN  # the head: painted face goes on top
        elif tv < t_ankle - (t_ankle - t_ball) * 0.35:
            region = BOOTS
        elif tv < t_knee:
            region = LEGS
        elif tv < t_thigh:
            region = TRUNKS
        else:
            region = TORSO
        ids[v.index] = region
    for poly in body.data.polygons:
        for li in poly.loop_indices:
            vi = body.data.loops[li].vertex_index
            uv2.data[li].uv = (ids[vi] / 8.0, 0.5)
    counts = {r: ids.count(r) for r in (SKIN, TORSO, TRUNKS, LEGS, BOOTS)}
    print('REGIONS', counts)


def shape_export_body():
    """Apply the reviewed body proportions to Body_A while leaving the clip rig's bones unchanged."""
    arm = bpy.data.objects['Wrestler_A']
    body = bpy.data.objects['Body_A']
    arm.animation_data_clear()
    body.data = body.data.copy()
    proportions.widen_neck(body)
    proportions.smooth_back_bulge(body)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    saved = {b.name: (b.head.copy(), b.tail.copy()) for b in arm.data.edit_bones}
    bpy.ops.object.mode_set(mode='OBJECT')
    proportions.move_shoulders(arm, body)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for b in arm.data.edit_bones:
        b.head, b.tail = saved[b.name]
    bpy.ops.object.mode_set(mode='OBJECT')
    proportions.apply_head_scale(arm, body, [], proportions.AVERAGE['head_scale'])
    arm.animation_data_clear()


def main():
    ids = built_moves()
    shape_export_body()
    clips = build_clips(ids)
    kept = prune_actions(clips)
    print('CLIPS', len(kept), ', '.join(kept))
    paint_regions()

    bpy.ops.object.select_all(action='DESELECT')
    body = bpy.data.objects['Body_A']
    arm = bpy.data.objects['Wrestler_A']
    body.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT,
        export_format='GLB',
        use_selection=True,
        export_materials='NONE',
        export_attributes=False,
        export_animations=True,
        export_animation_mode='ACTIONS',
        export_nla_strips=False,
        export_force_sampling=True,
        export_optimize_animation_size=False,
        export_anim_single_armature=True,
        export_reset_pose_bones=True,
        export_yup=True,
    )
    print('WROTE', OUT, os.path.getsize(OUT))


if __name__ == '__main__':
    main()
