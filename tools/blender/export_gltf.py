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


def build_clips(ids):
    """Build every move spec into the scene and return {game_move_id: [action names]}."""
    clip_names = []
    for move_id in ids:
        spec = movespec.load(os.path.join(HERE, 'moves', move_id + '.json'))
        movespec.build(spec)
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


def main():
    ids = built_moves()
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
