"""Bake modular Face/Eyes textures from the existing doll face atlas.

tools/blender/bake_doll_faces.sh --out /tmp/doll_faces
The default source is assets/sprites/doll/faces.webp. No art-folder dependency,
no per-face model export. The unchanged skinned model uses the same UV islands.
"""

import argparse
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import face_from_doll as fd  # noqa: E402
import wrap_paint as wp  # noqa: E402


def skull_vertices(body):
    """Use Head bone weights only for feature extents; neck pixels use palette."""
    names = {g.index: g.name.lower() for g in body.vertex_groups}
    points = []
    for v in body.data.vertices:
        weight = sum(g.weight for g in v.groups if names.get(g.group) == 'head')
        if weight > 0.65:
            points.append(tuple(body.matrix_world @ v.co))
    if len(points) < 10:
        raise ValueError('model has no measurable Head-weighted surface')
    return np.array(points, dtype=np.float32)


def face_frame(body, eyes):
    """Measure eye sockets/skull and canonicalize the exact rig orientation."""
    skull = skull_vertices(body)
    positions = np.array([tuple(eyes.matrix_world @ v.co) for v in eyes.data.vertices])
    # Imported raw and match GLBs have different world heading. Infer the
    # model's forward side from the actual separate eye mesh, not the camera.
    center = (skull.min(0) + skull.max(0)) * 0.5
    horizontal = positions.mean(0) - center
    horizontal[2] = 0
    direction = np.argmax(np.abs(horizontal[:2]))
    forward = np.zeros(3)
    forward[direction] = np.sign(horizontal[direction])
    if np.linalg.norm(horizontal) < 1e-5:
        raise ValueError('cannot infer skull forward side from eye geometry')
    up = np.array([0., 0., 1.])
    left = np.cross(up, forward)
    basis = np.stack((left, -forward, up), axis=1)
    skull, positions = skull @ basis, positions @ basis
    low, high = skull.min(0), skull.max(0)
    center_x = (high[0] + low[0]) / 2
    halfwidth = max((high[0] - low[0]) / 2, 1e-6)
    eye_x = np.median(np.abs((positions[:, 0] - center_x) / halfwidth))
    eye_y = np.median((high[2] - positions[:, 2]) / max(high[2] - low[2], 1e-6))
    if not 0.20 <= eye_x <= 0.65 or not 0.30 <= eye_y <= 0.67:
        raise ValueError(f'eye landmarks outside expected skull frame: {eye_x:.3f},{eye_y:.3f}')
    print('Measured rig face frame', low, high, 'eye', eye_x, eye_y, 'forward', forward)
    return low, high, (float(eye_x), float(eye_y)), basis


def uv_geometry(ob, size, *, head_only):
    """Rasterize existing UV triangles once, caching world surface samples."""
    me = ob.data
    mw = ob.matrix_world
    nm = mw.to_3x3().inverted_safe().transposed()
    vp = np.array([tuple(mw @ v.co) for v in me.vertices], dtype=np.float32)
    vn = np.array([tuple((nm @ v.normal).normalized()) for v in me.vertices], dtype=np.float32)
    weights = wp.head_weights(ob) if head_only else np.ones(len(me.vertices))
    uv = me.uv_layers.active or me.uv_layers[0]
    me.calc_loop_triangles()
    points, normals, indices = [], [], []
    for tri in me.loop_triangles:
        vids = np.array(tri.vertices, dtype=int)
        # Match the proposed modular Face mesh boundary (average head + neck
        # weights), so the same UV islands work when the mesh is split.
        if weights[vids].mean() <= 0.5:
            continue
        tex = np.array([uv.data[i].uv[:] for i in tri.loops], dtype=np.float32)
        for j in (1, 2):
            tex[j] -= np.round(tex[j] - tex[0])
        px = tex * size
        lo = np.floor(px.min(0)).astype(int)
        hi = np.ceil(px.max(0)).astype(int)
        if np.any(hi <= lo):
            continue
        denominator = ((px[1, 1] - px[2, 1]) * (px[0, 0] - px[2, 0])
                       + (px[2, 0] - px[1, 0]) * (px[0, 1] - px[2, 1]))
        if abs(denominator) < 1e-12:
            continue
        xs, ys = np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1])
        xx, yy = np.meshgrid(xs + 0.5, ys + 0.5)
        w0 = ((px[1, 1] - px[2, 1]) * (xx - px[2, 0])
              + (px[2, 0] - px[1, 0]) * (yy - px[2, 1])) / denominator
        w1 = ((px[2, 1] - px[0, 1]) * (xx - px[2, 0])
              + (px[0, 0] - px[2, 0]) * (yy - px[2, 1])) / denominator
        w2 = 1 - w0 - w1
        valid = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
        if not np.any(valid):
            continue
        bary = np.stack((w0[valid], w1[valid], w2[valid]), axis=1)
        points.append(bary @ vp[vids])
        n = bary @ vn[vids]
        normals.append(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-8))
        ix = np.broadcast_to(xs[None, :], valid.shape)[valid] % size
        iy = np.broadcast_to(ys[:, None], valid.shape)[valid] % size
        indices.append(iy * size + ix)
    if not points:
        raise ValueError(f'no UV face samples on {ob.name}')
    return np.concatenate(points), np.concatenate(normals), np.concatenate(indices)


def bake(face, geometry, frame, size):
    points, normals, indices = geometry
    lo, hi, eye, basis = frame
    points, normals = points @ basis, normals @ basis
    x = (points[:, 0] - (lo[0] + hi[0]) * 0.5) / max((hi[0] - lo[0]) * 0.5, 1e-6)
    y = (hi[2] - points[:, 2]) / max(hi[2] - lo[2], 1e-6)
    front = (hi[1] - points[:, 1]) / max(hi[1] - lo[1], 1e-6)
    rgb, mask = fd.sample(face, x, y, front, normals, eye)
    # Never use uninitialized memory to decide UV validity.
    canvas = np.zeros((size * size, 3), dtype=np.float32)
    skin = np.zeros((size * size, 3), dtype=np.float32)
    known = np.zeros(size * size, dtype=bool)
    canvas[indices] = rgb
    skin[indices] = mask[:, None]
    known[indices] = True
    known = known.reshape(size, size)
    return (wp.dilate(canvas.reshape(size, size, 3), known, passes=10),
            wp.dilate(skin.reshape(size, size, 3), known, passes=10))


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pixels', required=True, help='decoded top-down sRGB RGBA .npy from the wrapper')
    parser.add_argument('--model', default=wp.MODEL)
    parser.add_argument('--out', required=True)
    parser.add_argument('--face-size', type=int, default=512)
    parser.add_argument('--eyes-size', type=int, default=256)
    args = parser.parse_args(argv)
    os.makedirs(args.out, exist_ok=True)
    if args.face_size <= 0 or args.eyes_size <= 0:
        raise ValueError('texture sizes must be positive')
    source = np.load(args.pixels, allow_pickle=False)
    faces = [fd.prepare(tile, identity=i) for i,tile in enumerate(fd.cells(source))]
    _, meshes = wp.import_model(args.model)
    meshes = wp.remove_eyebrows(meshes)
    body = max(meshes, key=lambda o: len(o.data.vertices))
    eyes = next((o for o in meshes if 'eye' in o.name.lower() and o is not body), None)
    if eyes is None:
        raise ValueError('model must have its separate Eyes mesh')
    frame = face_frame(body, eyes)
    geo_body = uv_geometry(body, args.face_size, head_only=True)
    geo_eyes = uv_geometry(eyes, args.eyes_size, head_only=False)
    entries = []
    for i, face in enumerate(faces):
        tag = f'{i:02d}'
        color, skin_mask = bake(face, geo_body, frame, args.face_size)
        eyes_color, _ = bake(face, geo_eyes, frame, args.eyes_size)
        paths = dict(face=f'face_{tag}.png', eyes=f'eyes_{tag}.png', skin=f'face_skin_{tag}.png')
        fd.write_rgb_png(os.path.join(args.out, paths['face']), color)
        fd.write_rgb_png(os.path.join(args.out, paths['eyes']), eyes_color)
        fd.write_rgb_png(os.path.join(args.out, paths['skin']), skin_mask)
        entries.append(dict(id=i, **paths, skin_ref=[round(float(v), 5) for v in face.skin]))
        print('Baked identity', i, 'from existing doll art')
    with open(os.path.join(args.out, 'faces.json'), 'w') as f:
        json.dump(dict(faces=entries), f, indent=2)
        f.write('\n')


if __name__ == '__main__':
    main()
