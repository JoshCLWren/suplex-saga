"""Builds the painted wrestler GLBs and modular face textures used by the live 3D match.

Run: blender -b -P tools/blender/build_match_wrestlers.py -- --art /path/to/suplex-saga-art

Reads the approved paintings from the art folder and writes:
  assets/3d/match/painted_a.glb  (body_wrestler + Face + Eyes + hair_mohawk)
  assets/3d/match/painted_b.glb  (body_wrestler + Face + Eyes, no hair)
  assets/3d/match/faces/face_00.png .. face_04.png  (head textures for the painted faces)
  assets/3d/match/faces/eyes_00.png .. eyes_04.png  (eye textures for the same faces)

The meshes keep the existing match rig: the armature is named Wrestler_A and faces +X, so the
clips in assets/3d/match/wrestler.glb play on them. Body, face, eyes and hair are separate skinned
meshes with their own unlit materials and textures. Both GLBs carry face 00 as their default; the
live match swaps Face_paint and Eyes_paint to the texture matching each wrestler's saved face.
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
    {'name': 'painted_a', 'body': 'body_wrestler.png', 'hair': 'hair_mohawk.png'},
    {'name': 'painted_b', 'body': 'body_wrestler.png', 'hair': None},
]
# head_face_00..03 are faces 0-3; head_face2 is the older painting now used as face 4.
FACE_PAINTINGS = [
    ('head_face_00.png', '00'),
    ('head_face_01.png', '01'),
    ('head_face_02.png', '02'),
    ('head_face_03.png', '03'),
    ('head_face2.png', '04'),
]
BODY_TEX = 1024
FACE_TEX = 512
HAIR_TEX = 512
EYES_TEX = 256
HAIR_OFFSET = 0.004
HEAD_CUT = 0.5


def hair_paint_for_texture(cells):
    """Keep the painted hair colours; fill the green mask and background with the mean hair colour."""
    out = []
    for c in cells:
        mask = c['hair'] > 0.5
        mean = c['rgb'][mask].mean(0) if mask.any() else np.array([0.3, 0.2, 0.12], dtype=np.float32)
        rgb = np.where(mask[..., None], c['rgb'], mean).astype(np.float32)
        out.append({'rgb': rgb, 'hair': np.ones_like(c['hair']), 'w': c['w'], 'h': c['h']})
    return out


def split_head(body):
    """Move the head polygons, weighted to the head and neck, into a separate skinned Face mesh."""
    weights = wp.head_weights(body)
    head_faces = {
        p.index
        for p in body.data.polygons
        if sum(weights[i] for i in p.vertices) / len(p.vertices) > HEAD_CUT
    }
    face = body.copy()
    face.data = body.data.copy()
    face.name = 'Face'
    face.data.name = 'Face'
    for coll in body.users_collection:
        coll.objects.link(face)
    for target, keep_head in ((face, True), (body, False)):
        bm = bmesh.new()
        bm.from_mesh(target.data)
        bm.faces.ensure_lookup_table()
        drop = [f for f in bm.faces if (f.index in head_faces) != keep_head]
        bmesh.ops.delete(bm, geom=drop, context='FACES')
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context='VERTS')
        bm.to_mesh(target.data)
        bm.free()
        target.data.update()
    return face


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


def assign_material(o, mat):
    o.data.materials.clear()
    o.data.materials.append(mat)
    for p in o.data.polygons:
        p.material_index = 0


def write_and_assign(o, rgb, tex_dir, mat_name):
    path = os.path.join(tex_dir, o.name.replace('.', '_') + '.png')
    wp.write_png(path, rgb, o.name + '_paint')
    mat = wp.make_material(mat_name, path)
    assign_material(o, mat)


def prepare_model(model):
    wp.reset()
    arm, meshes = wp.import_model(model) if model else wp.import_model()
    frames = {'head': wp.view_frames('head', meshes), 'body': wp.view_frames('body', meshes)}
    meshes = wp.remove_eyebrows(meshes)
    body = max(meshes, key=lambda o: len(o.data.vertices))
    eyes = next(o for o in meshes if o is not body)
    return arm, frames, body, eyes


def build_faces(model, art_dir, faces_dir):
    """Bake each painted head painting onto the Face and Eyes meshes as standalone textures."""
    _, frames, body, eyes = prepare_model(model)
    face = split_head(body)
    os.makedirs(faces_dir, exist_ok=True)
    for painting, tag in FACE_PAINTINGS:
        head_paint = wp.load_paint(os.path.join(art_dir, painting))
        paints = (None, head_paint, None)
        face_rgb = wp.bake_mesh(face, paints, frames, FACE_TEX, {}, head_only=True)
        wp.write_png(os.path.join(faces_dir, f'face_{tag}.png'), face_rgb, f'face_{tag}')
        eyes_rgb = wp.bake_mesh(eyes, paints, frames, EYES_TEX, {}, head_only=True)
        wp.write_png(os.path.join(faces_dir, f'eyes_{tag}.png'), eyes_rgb, f'eyes_{tag}')
        print('FACE', tag, painting)


def build_one(cfg, art_dir, out_dir, faces_dir, model=None):
    arm, frames, body, eyes = prepare_model(model)
    body_paint = wp.load_paint(os.path.join(art_dir, cfg['body']))
    hair_paint = wp.load_paint(os.path.join(art_dir, cfg['hair'])) if cfg['hair'] else None

    hair = make_hair_mesh(body, hair_paint, frames['head']) if hair_paint else None
    face = split_head(body)
    tmp = tempfile.mkdtemp(prefix='match_wrestler_')
    try:
        rgb = wp.bake_mesh(body, (body_paint, None, None), frames, BODY_TEX, {})
        write_and_assign(body, rgb, tmp, body.name + '_paint')
        assign_material(face, wp.make_material('Face_paint', os.path.join(faces_dir, 'face_00.png')))
        assign_material(eyes, wp.make_material('Eyes_paint', os.path.join(faces_dir, 'eyes_00.png')))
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

        export_meshes = [body, face, eyes] + ([hair] if hair else [])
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
    ap.add_argument(
        '--art',
        required=True,
        help='folder with body_wrestler.png, head_face_00..03.png, head_face2.png and hair_mohawk.png',
    )
    ap.add_argument('--out', default=os.path.join(ROOT, 'assets', '3d', 'match'))
    ap.add_argument('--model', help='optional reshaped body glTF to wrap instead of the default Quaternius body')
    args = ap.parse_args(argv)
    model = os.path.abspath(args.model) if args.model else None
    art_dir = os.path.abspath(args.art)
    out_dir = os.path.abspath(args.out)
    faces_dir = os.path.join(out_dir, 'faces')
    build_faces(model, art_dir, faces_dir)
    for cfg in PAINTED:
        build_one(cfg, art_dir, out_dir, faces_dir, model)


if __name__ == '__main__':
    main()
