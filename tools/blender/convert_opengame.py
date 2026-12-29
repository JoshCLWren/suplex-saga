"""Fits OpenGame characters onto the match skeleton, so the move clips play on them.

Run by tools/roster/build.py, or for one man:
blender -b --factory-startup -P tools/blender/convert_opengame.py -- --src in.glb --out out.glb

A character from https://opengame.io/gcd (rigged model without animations) is rewritten with its mesh and skin weights moved onto the joints of Wrestler_A,
thinned for phones, with its colour texture only, Draco and WebP compressed. Licence:
https://github.com/opengamehq/game-character-database/blob/main/LICENSE.md (use in a game; never redistribute).
"""

import argparse
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RIG = os.path.join(ROOT, 'assets', '3d', 'match', 'painted_a.glb')
FACES = 30000
TEXTURE = 1024


def bone_table():
    """Their bone -> (our bone, their child that sets the direction, or None)."""
    table = {
        'Hips': ('pelvis', 'Spine'), 'Spine': ('spine_01', 'Spine1'), 'Spine1': ('spine_02', 'Spine2'),
        'Spine2': ('spine_03', 'Neck'), 'Neck': ('neck_01', 'Head'), 'Head': ('Head', None),
    }
    for theirs, s in (('Left', 'l'), ('Right', 'r')):
        chains = [
            ('Shoulder', 'clavicle'), ('Arm', 'upperarm'), ('ForeArm', 'lowerarm'), ('Hand', 'hand'),
        ]
        for i, (a, b) in enumerate(chains):
            child = theirs + (chains[i + 1][0] if i + 1 < len(chains) else 'HandMiddle1')
            table[theirs + a] = (f'{b}_{s}', child)
        for finger in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'):
            for n in (1, 2, 3):
                child = f'{theirs}Hand{finger}{n + 1}' if n < 3 else None
                table[f'{theirs}Hand{finger}{n}'] = (f'{finger.lower()}_0{n}_{s}', child)
        table[theirs + 'UpLeg'] = (f'thigh_{s}', theirs + 'Leg')
        table[theirs + 'Leg'] = (f'calf_{s}', theirs + 'Foot')
        table[theirs + 'Foot'] = (f'foot_{s}', None)
        table[theirs + 'ToeBase'] = (f'ball_{s}', None)
    return table


def load(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return set(bpy.data.objects) - before


def colour_texture(mesh):
    """The image feeding Base Color."""
    for slot in mesh.material_slots:
        for node in slot.material.node_tree.nodes:
            if node.type == 'BSDF_PRINCIPLED' and node.inputs['Base Color'].is_linked:
                return node.inputs['Base Color'].links[0].from_node.image
    raise ValueError(f'no colour texture on {mesh.name}')


def convert(path, out_path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ours = load(RIG)
    arm = next(o for o in ours if o.type == 'ARMATURE')
    arm.animation_data_clear()
    for o in ours:
        if o != arm:
            bpy.data.objects.remove(o)

    theirs = load(path)
    their_arm = next(o for o in theirs if o.type == 'ARMATURE')
    mesh = max((o for o in theirs if o.type == 'MESH' and o.find_armature()), key=lambda o: len(o.data.vertices))

    # Both into world space, theirs turned to face +X like ours.
    turn = Matrix.Rotation(math.radians(90), 4, 'Z')
    mesh_world = turn @ mesh.matrix_world
    short = lambda name: name.split(':')[-1]
    joint = {short(b.name): turn @ their_arm.matrix_world @ b.head_local for b in their_arm.data.bones}
    target = {b.name: arm.matrix_world @ b.head_local for b in arm.data.bones}
    mesh.parent = None
    mesh.data.transform(mesh_world)
    mesh.matrix_world = Matrix.Identity(4)
    mesh.modifiers.clear()

    moves = {}
    table = bone_table()
    parent_turn = {}
    for name, (ours_name, child) in table.items():
        if name not in joint:  # some characters have no finger bones
            continue
        p, q = joint[name], target[ours_name]
        linear = Matrix.Identity(3)
        if child and child in joint:
            have = joint[child] - p
            want = target[table[child][0]] - q if child in table else have
            if name in ('Hips', 'Spine', 'Spine1', 'Spine2', 'Neck'):
                # The trunk stays upright: only its height changes.
                linear = Matrix.Diagonal((1.0, 1.0, want.z / have.z))
            else:
                swing = have.rotation_difference(want).to_matrix()
                axis = have.normalized()
                stretch = Matrix.Identity(3)
                k = want.length / have.length - 1.0
                for i in range(3):
                    for j in range(3):
                        stretch[i][j] += k * axis[i] * axis[j]
                linear = swing @ stretch
        elif name[-1] == '3':
            linear = parent_turn.get(name[:-1] + '2', linear)
        parent_turn[name] = linear
        moves[name] = (np.array(p), np.array(q), np.array(linear), ours_name)

    names = [short(g.name) for g in mesh.vertex_groups]
    for v in mesh.data.vertices:
        co, total, out = np.array(v.co), 0.0, np.zeros(3)
        for g in v.groups:
            if names[g.group] in moves:
                p, q, linear, _ = moves[names[g.group]]
                out += (q + linear @ (co - p)) * g.weight
                total += g.weight
        if total > 0:
            v.co = out / total
    for group in mesh.vertex_groups:
        if short(group.name) in moves:
            group.name = moves[short(group.name)][3]

    bpy.context.view_layer.objects.active = mesh
    # glTF splits vertices along every texture seam; weld them or thinning tears the skin apart.
    weld = bmesh.new()
    weld.from_mesh(mesh.data)
    bmesh.ops.remove_doubles(weld, verts=weld.verts, dist=1e-5)
    weld.to_mesh(mesh.data)
    weld.free()
    thin = mesh.modifiers.new('thin', 'DECIMATE')
    thin.ratio = min(1.0, FACES / len(mesh.data.polygons))
    bpy.ops.object.modifier_apply(modifier=thin.name)

    image = colour_texture(mesh)
    image.scale(TEXTURE, TEXTURE)
    image.pack()
    mat = bpy.data.materials.new('opengame')
    mat.use_nodes = True
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Roughness'].default_value = 0.8
    shader.inputs['Metallic'].default_value = 0.0
    tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = image
    mat.node_tree.links.new(tex.outputs['Color'], shader.inputs['Base Color'])
    mesh.data.materials.clear()
    mesh.data.materials.append(mat)
    for poly in mesh.data.polygons:
        poly.material_index = 0

    mesh.name = 'Body'
    mesh.parent = arm
    mesh.matrix_parent_inverse = arm.matrix_world.inverted()
    mesh.modifiers.new('arm', 'ARMATURE').object = arm
    bpy.ops.object.select_all(action='DESELECT')
    mesh.select_set(True)
    arm.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=out_path, export_format='GLB', use_selection=True, export_animations=False,
        export_image_format='WEBP', export_image_quality=75, export_draco_mesh_compression_enable=True,
    )
    print('WROTE', out_path, os.path.getsize(out_path), 'faces', len(mesh.data.polygons))


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--src', required=True, help='a downloaded OpenGame <id>.glb (rigged model, no animations)')
    ap.add_argument('--out', required=True, help='where to write the fitted .glb')
    args = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    convert(os.path.abspath(args.src), os.path.abspath(args.out))


if __name__ == '__main__':
    main()
