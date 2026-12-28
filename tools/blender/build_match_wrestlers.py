"""Builds the two painted wrestler GLBs used by the live 3D match.

Run: blender -b -P tools/blender/build_match_wrestlers.py -- --art /path/to/suplex-saga-art

Reads the approved paintings from the art folder and writes:
  assets/3d/match/painted_a.glb  (body_wrestler + head_face2 + hair_mohawk)
  assets/3d/match/painted_b.glb  (body_wrestler + head_paint_test, no hair)

The meshes keep the existing match rig: the armature is named Wrestler_A and faces +X, so the
clips in assets/3d/match/wrestler.glb play on them. Materials are unlit, the separate eyebrow mesh
is dropped, and the hair is a skinned Hair mesh with its own texture.
"""

import argparse
import bmesh
import math
import os
import sys
import tempfile

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import wrap_paint as wp  # noqa: E402

PAINTED = [
    {'name': 'painted_a', 'body': 'body_wrestler.png', 'head': 'head_face2.png', 'hair': 'hair_mohawk.png'},
    {'name': 'painted_b', 'body': 'body_wrestler.png', 'head': 'head_paint_test.png', 'hair': None},
]
BODY_TEX = 1024
HAIR_TEX = 512
EYES_TEX = 256
HAIR_OFFSET = 0.004


def hair_paint_for_texture(cells):
    """Keep the painted hair colours; fill the green mask and background with the mean hair colour."""
    out = []
    for c in cells:
        mask = c['hair'] > 0.5
        mean = c['rgb'][mask].mean(0) if mask.any() else np.array([0.3, 0.2, 0.12], dtype=np.float32)
        rgb = np.where(mask[..., None], c['rgb'], mean).astype(np.float32)
        out.append({'rgb': rgb, 'hair': np.ones_like(c['hair']), 'w': c['w'], 'h': c['h']})
    return out


def make_hair_mesh(body, hair_paint, frame):
    """Duplicate the scalp faces covered by the hair painting into a separate skinned Hair mesh."""
    me = body.data
    mw = body.matrix_world
    nmat = mw.to_3x3().inverted_safe().transposed()
    head = wp.head_weights(body)
    head = wp.smoothstep(0.35, 0.55, head)
    centers, normals, masks = [], [], []
    for poly in me.polygons:
        centers.append(tuple(mw @ poly.center))
        normals.append(tuple((nmat @ poly.normal).normalized()))
        masks.append(float(np.mean([head[i] for i in poly.vertices])))
    if not centers:
        return None
    P = np.array(centers, dtype=np.float32)
    N = np.array(normals, dtype=np.float32)
    M = np.array(masks, dtype=np.float32)
    _, alpha = wp.sample_piece(hair_paint, frame, P, N, hair=True)
    keep = set(int(i) for i in np.nonzero((M > 0.5) & (alpha > 0.5))[0])
    if not keep:
        return None

    hair = body.copy()
    hair.data = body.data.copy()
    hair.name = 'Hair'
    hair.data.name = 'Hair'
    for coll in body.users_collection:
        coll.objects.link(hair)
    bm = bmesh.new()
    bm.from_mesh(hair.data)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in keep], context='FACES')
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context='VERTS')
    bm.to_mesh(hair.data)
    bm.free()
    hair.data.update()
    for v in hair.data.vertices:
        v.co += v.normal * HAIR_OFFSET
    hair.data.update()
    return hair


def write_and_assign(o, rgb, tex_dir, mat_name):
    path = os.path.join(tex_dir, o.name.replace('.', '_') + '.png')
    wp.write_png(path, rgb, o.name + '_paint')
    mat = wp.make_material(mat_name, path)
    o.data.materials.clear()
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.material_index = 0


def build_one(cfg, art_dir, out_dir, model=None):
    wp.reset()
    arm, meshes = wp.import_model(model) if model else wp.import_model()
    frames = {'head': wp.view_frames('head', meshes), 'body': wp.view_frames('body', meshes)}
    meshes = wp.remove_eyebrows(meshes)
    body_paint = wp.load_paint(os.path.join(art_dir, cfg['body']))
    head_paint = wp.load_paint(os.path.join(art_dir, cfg['head']))
    hair_paint = wp.load_paint(os.path.join(art_dir, cfg['hair'])) if cfg['hair'] else None

    body = max(meshes, key=lambda o: len(o.data.vertices))
    tmp = tempfile.mkdtemp(prefix='match_wrestler_')
    try:
        hair = make_hair_mesh(body, hair_paint, frames['head']) if hair_paint else None
        base_paints = (body_paint, head_paint, None)
        for o in meshes:
            size = BODY_TEX if o is body else EYES_TEX
            rgb = wp.bake_mesh(o, base_paints, frames, size, {})
            write_and_assign(o, rgb, tmp, o.name + '_paint')
        if hair:
            hp = hair_paint_for_texture(hair_paint)
            hpaints = (None, hp, hp)
            rgb = wp.bake_mesh(hair, hpaints, frames, HAIR_TEX, {'Hair': np.ones(len(hair.data.vertices), np.float32)})
            write_and_assign(hair, rgb, tmp, 'Hair_paint')

        # Match the clip rig's root node and facing (+X in the match ring).
        arm.name = 'Wrestler_A'
        arm.data.name = 'Wrestler_A'
        arm.rotation_mode = 'XYZ'
        arm.rotation_euler = (0.0, 0.0, math.radians(90))
        arm.location = (0.0, 0.0, -0.01684)

        export_meshes = meshes + ([hair] if hair else [])
        bpy.ops.object.select_all(action='DESELECT')
        for o in export_meshes:
            o.select_set(True)
        arm.select_set(True)
        bpy.context.view_layer.objects.active = arm
        out = os.path.join(out_dir, cfg['name'] + '.glb')
        os.makedirs(out_dir, exist_ok=True)
        bpy.ops.export_scene.gltf(
            filepath=out,
            export_format='GLB',
            use_selection=True,
            export_yup=True,
            export_apply=False,
            export_animations=False,
        )
        print('WROTE', out, os.path.getsize(out), 'meshes', [o.name for o in export_meshes])
    finally:
        for f in os.listdir(tmp):
            os.remove(os.path.join(tmp, f))
        os.rmdir(tmp)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--art', required=True, help='folder with body_wrestler.png, head_face2.png, head_paint_test.png, hair_mohawk.png')
    ap.add_argument('--out', default=os.path.join(ROOT, 'assets', '3d', 'match'))
    ap.add_argument('--model', help='optional reshaped body glTF to wrap instead of the default Quaternius body')
    args = ap.parse_args(argv)
    model = os.path.abspath(args.model) if args.model else None
    for cfg in PAINTED:
        build_one(cfg, os.path.abspath(args.art), os.path.abspath(args.out), model)


if __name__ == '__main__':
    main()
