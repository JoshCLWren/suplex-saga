"""Bake the 2D doll face cells onto our 3D head.

Write separate Face and Eyes textures for the modular match rig.

  tools/blender/bake_faces.sh --faces 0,1,2,3 --out /tmp/bake_faces \\
      --compare /path/bake_compare.png --art /path/suplex-saga-art
  tools/blender/bake_faces.sh --faces all --out /tmp/bake_faces \\
      --sheet /path/bake_all.png
"""

import argparse
import math
import os
import sys
import tempfile

import bmesh
import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import wrap_paint as wp  # noqa: E402

from face_patches import sample_patches  # noqa: E402

FACE_SHEET = os.path.join(ROOT, 'assets', 'sprites', 'doll', 'faces.webp')
DEFAULT_ART = os.path.join(os.path.dirname(ROOT), 'suplex-saga-art')
DEFAULT_OUT = os.path.join(HERE, 'out', 'bake_faces')
FACE_COLS, FACE_ROWS, FACE_CELL = 8, 3, 384
FACE_COUNT = FACE_COLS * FACE_ROWS
YAW = -35.0  # the face cells are three-quarter views turned to the right
CHECK_BG = np.array([0.93, 0.93, 0.93], dtype=np.float32)


def view_angles(yaw=YAW):
    return (('front', 0.0), ('three-quarter', yaw), ('left', -90.0), ('right', 90.0))

FONT = {
    '0': ('111', '101', '101', '101', '111'),
    '1': ('010', '110', '010', '010', '111'),
    '2': ('111', '001', '111', '100', '111'),
    '3': ('111', '001', '111', '001', '111'),
    '4': ('101', '101', '111', '001', '001'),
    '5': ('111', '100', '111', '001', '111'),
    '6': ('111', '100', '111', '101', '111'),
    '7': ('111', '001', '001', '001', '001'),
    '8': ('111', '101', '111', '101', '111'),
    '9': ('111', '101', '111', '001', '111'),
    'A': ('010', '101', '111', '101', '101'),
    'B': ('110', '101', '110', '101', '110'),
    'C': ('011', '100', '100', '100', '011'),
    'D': ('110', '101', '101', '101', '110'),
    'E': ('111', '100', '110', '100', '111'),
    'F': ('111', '100', '110', '100', '100'),
    'G': ('011', '100', '101', '101', '011'),
    'H': ('101', '101', '111', '101', '101'),
    'I': ('111', '010', '010', '010', '111'),
    'J': ('001', '001', '001', '101', '010'),
    'K': ('101', '101', '110', '101', '101'),
    'L': ('100', '100', '100', '100', '111'),
    'M': ('101', '111', '111', '101', '101'),
    'N': ('101', '111', '111', '111', '101'),
    'O': ('010', '101', '101', '101', '010'),
    'P': ('110', '101', '110', '100', '100'),
    'Q': ('010', '101', '101', '111', '011'),
    'R': ('110', '101', '110', '101', '101'),
    'S': ('011', '100', '010', '001', '110'),
    'T': ('111', '010', '010', '010', '010'),
    'U': ('101', '101', '101', '101', '111'),
    'V': ('101', '101', '101', '101', '010'),
    'W': ('101', '101', '111', '111', '101'),
    'X': ('101', '101', '010', '101', '101'),
    'Y': ('101', '101', '010', '010', '010'),
    'Z': ('111', '001', '010', '100', '111'),
    '-': ('000', '000', '111', '000', '000'),
    '.': ('000', '000', '000', '000', '010'),
    '/': ('001', '001', '010', '100', '100'),
    ' ': ('000', '000', '000', '000', '000'),
}


def load_face_cells(path=FACE_SHEET):
    """Split faces.webp into cells (bottom-up RGBA, same order as FACE_NAMES)."""
    px = wp.read_png(path)
    cells = []
    for i in range(FACE_COUNT):
        col, row_from_top = i % FACE_COLS, i // FACE_COLS
        x0 = col * FACE_CELL
        y0 = (FACE_ROWS - 1 - row_from_top) * FACE_CELL
        cells.append(px[y0:y0 + FACE_CELL, x0:x0 + FACE_CELL].astype(np.float32))
    return cells


def skin_colour(rgba):
    """Median skin tone of the cell, ignoring dark linework."""
    rgb, alpha = rgba[..., :3], rgba[..., 3]
    opaque = alpha > 0.9
    skin = opaque & (rgb.mean(axis=-1) > 0.25)
    if not skin.any():
        skin = opaque
    if not skin.any():
        return np.array([0.8, 0.6, 0.45], dtype=np.float32)
    return np.median(rgb[skin], axis=0).astype(np.float32)


def isolate_head(body):
    """Keep the same polygons and UVs as the modular match Face (#595)."""
    weights = wp.head_weights(body)
    bm = bmesh.new()
    bm.from_mesh(body.data)
    drop = [f for f in bm.faces if sum(weights[v.index] for v in f.verts) <= .5 * len(f.verts)]
    bmesh.ops.delete(bm, geom=drop, context='FACES')
    bm.to_mesh(body.data)
    bm.free()
    body.name = 'Face'


def bake_mesh_face(o, cell, index, skin, size):
    me = o.data
    mw = o.matrix_world
    vp = np.array([tuple(mw @ v.co) for v in me.vertices], dtype=np.float32)
    uv_layer = me.uv_layers.active or me.uv_layers[0]
    me.calc_loop_triangles()

    ps, idxs = [], []
    for tri in me.loop_triangles:
        loops = tri.loops
        verts = tri.vertices
        uv = np.array([uv_layer.data[li].uv[:] for li in loops], dtype=np.float32)
        for k in (1, 2):
            uv[k] -= np.round(uv[k] - uv[0])
        px = uv * np.array([size, size], dtype=np.float32)
        x0 = int(math.floor(px[:, 0].min()))
        x1 = int(math.ceil(px[:, 0].max()))
        y0 = int(math.floor(px[:, 1].min()))
        y1 = int(math.ceil(px[:, 1].max()))
        if x1 <= x0 or y1 <= y0:
            continue
        denom = ((px[1, 1] - px[2, 1]) * (px[0, 0] - px[2, 0])
                 + (px[2, 0] - px[1, 0]) * (px[0, 1] - px[2, 1]))
        if abs(denom) < 1e-12:
            continue
        xs = np.arange(x0, x1) + 0.5
        ys = np.arange(y0, y1) + 0.5
        X = xs[:, None]
        Y = ys[None, :]
        w0 = ((px[1, 1] - px[2, 1]) * (X - px[2, 0]) + (px[2, 0] - px[1, 0]) * (Y - px[2, 1])) / denom
        w1 = ((px[2, 1] - px[0, 1]) * (X - px[2, 0]) + (px[0, 0] - px[2, 0]) * (Y - px[2, 1])) / denom
        w2 = 1.0 - w0 - w1
        inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
        if not inside.any():
            continue
        ix = np.broadcast_to(np.arange(x0, x1)[:, None], inside.shape)[inside] % size
        iy = np.broadcast_to(np.arange(y0, y1)[None, :], inside.shape)[inside] % size
        a = w0[inside][:, None]
        b = w1[inside][:, None]
        c = w2[inside][:, None]
        vids = [int(i) for i in verts]
        ps.append(a * vp[vids[0]] + b * vp[vids[1]] + c * vp[vids[2]])
        idxs.append((iy * size + ix).astype(np.int64))
    if not ps:
        return np.full((size, size, 3), skin, dtype=np.float32)

    P = np.concatenate(ps)
    idx = np.concatenate(idxs)
    colors = np.empty((len(P), 3), dtype=np.float32)
    step = 120000
    for s in range(0, len(P), step):
        e = min(s + step, len(P))
        colors[s:e] = sample_patches(cell, index, P[s:e], skin)

    canvas = np.zeros((size, size, 4), dtype=np.float32)
    flat = canvas.reshape(-1, 4)
    flat[idx] = np.concatenate([np.clip(colors, 0, 1), np.ones((len(colors), 1), np.float32)], axis=1)
    known = flat[:, 3] > 0
    return wp.dilate(flat[:, :3].reshape(size, size, 3), known.reshape(size, size), passes=10)


def setup_check_camera():
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('BakeCheckCam')
    cam.type = 'ORTHO'
    co = bpy.data.objects.new('BakeCheckCam', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 2
    sc.cycles.use_denoising = False
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    return sc, co


def render_views(sc, co, frame, res, tmp, tag, views):
    ctr, ortho = frame
    sc.camera.data.ortho_scale = ortho
    sc.render.resolution_x = sc.render.resolution_y = res
    out = {}
    for name, angle in views:
        r = math.radians(angle)
        d = Vector((math.sin(r), -math.cos(r), 0.0))
        co.location = ctr + d * 10.0
        co.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        path = os.path.join(tmp, f'{tag}_{name}.png')
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
        out[name] = wp.read_png(path)
    return out


def assign_textures(meshes, rgbs, tag, folder):
    for o, rgb in zip(meshes, rgbs):
        name = f'{o.name.lower()}_{tag}'
        path = os.path.join(folder, name + '.png')
        wp.write_png(path, rgb, name)
        mat = wp.make_material(f'{o.name}_paint', path)
        o.data.materials.clear()
        o.data.materials.append(mat)
        for p in o.data.polygons:
            p.material_index = 0


def flatten(rgba, size, bg=CHECK_BG):
    """Bottom-up RGBA render to top-down RGB at the target size."""
    h, w = rgba.shape[:2]
    ys = np.minimum((np.arange(size) * h / size).astype(np.int32), h - 1)
    xs = np.minimum((np.arange(size) * w / size).astype(np.int32), w - 1)
    small = rgba[ys][:, xs]
    rgb = small[..., :3] * small[..., 3:4] + bg * (1.0 - small[..., 3:4])
    return np.flipud(rgb)


def draw_text(canvas, xy, text, scale=2, colour=(0.1, 0.1, 0.1)):
    x, y = xy
    h, w = canvas.shape[:2]
    for ch in text.upper():
        glyph = FONT.get(ch, FONT[' '])
        for gy, row in enumerate(glyph):
            for gx, bit in enumerate(row):
                if bit != '1':
                    continue
                y0 = y + gy * scale
                x0 = x + gx * scale
                if 0 <= y0 and y0 + scale <= h and 0 <= x0 and x0 + scale <= w:
                    canvas[y0:y0 + scale, x0:x0 + scale] = colour
        x += 4 * scale


def compose_compare(rows, tile, views):
    pad, header = 6, 28
    labels = ['2D'] + [f'{kind} {view}' for kind in ('BAKED', 'PAINTED')
                       for view in ('FRONT', '3Q', 'LEFT', 'RIGHT')]
    width = len(labels) * (tile + pad) + pad
    height = header + len(rows) * (tile + pad) + pad
    canvas = np.full((height, width, 3), 0.97, dtype=np.float32)
    for c, label in enumerate(labels):
        draw_text(canvas, (pad + c * (tile + pad) + 4, 8), label, 2)
    for r, row in enumerate(rows):
        y = header + pad + r * (tile + pad)
        canvas[y:y + tile, pad:pad + tile] = flatten(row['original'], tile)
        draw_text(canvas, (pad + 6, y + 6), str(row['face']), 3)
        for i, (view, _) in enumerate(views):
            x = pad + (i + 1) * (tile + pad)
            canvas[y:y + tile, x:x + tile] = flatten(row['baked'][view], tile)
            x = pad + (i + 1 + len(views)) * (tile + pad)
            canvas[y:y + tile, x:x + tile] = flatten(row['painted'][view], tile)
    return canvas


def compose_sheet(rows, tile, views):
    per = len(views)
    cols, gap, header = 4, 4, 24
    face_w = per * tile
    nrows = (len(rows) + cols - 1) // cols
    width = cols * face_w + (cols + 1) * gap
    height = header + nrows * (tile + gap) + gap
    canvas = np.full((height, width, 3), 0.97, dtype=np.float32)
    for i, row in enumerate(rows):
        cx, cy = i % cols, i // cols
        x0 = gap + cx * (face_w + gap)
        y0 = header + gap + cy * (tile + gap)
        for j, (view, _) in enumerate(views):
            canvas[y0:y0 + tile, x0 + j * tile:x0 + (j + 1) * tile] = flatten(row['baked'][view], tile)
        draw_text(canvas, (x0 + 4, y0 + 4), f'{row["face"]}', 2)
    return canvas


def parse_faces(text):
    if text.strip().lower() == 'all':
        return list(range(FACE_COUNT))
    return [int(p) for p in text.split(',') if p.strip()]


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--faces', default='all', help='comma list of face cells, or "all"')
    ap.add_argument('--out', default=DEFAULT_OUT, help='folder for the Face and Eyes textures')
    ap.add_argument('--compare', help='write a 2D / baked / painted comparison sheet here (selected faces)')
    ap.add_argument('--sheet', help='write a contact sheet of the selected faces here')
    ap.add_argument('--art', default=DEFAULT_ART, help='folder with the painted head_face_XX.png files')
    ap.add_argument('--yaw', type=float, default=YAW, help='three-quarter camera angle of the face cells')
    ap.add_argument('--tex', type=int, default=512, help='texture size for the head')
    ap.add_argument('--render', type=int, default=512, help='render size for the comparison tiles')
    ap.add_argument('--sheet-tile', type=int, default=256, help='render size for the contact sheet tiles')
    ap.add_argument('--model', default=wp.MODEL, help='head body glTF')
    args = ap.parse_args(argv)

    face_ids = parse_faces(args.faces)
    cells = load_face_cells()

    wp.reset()
    _, meshes = wp.import_model(args.model)
    frames = {'head': wp.view_frames('head', meshes), 'body': wp.view_frames('body', meshes)}
    meshes = wp.remove_eyebrows(meshes)
    eyes = next(o for o in meshes if o.name == 'Eyes')
    body = max(meshes, key=lambda o: len(o.data.vertices))
    isolate_head(body)
    meshes = [body, eyes]

    os.makedirs(args.out, exist_ok=True)
    sc, co = setup_check_camera()
    views = view_angles(args.yaw)
    tmp = tempfile.mkdtemp(prefix='bake_faces_')
    rows = []
    try:
        for i in face_ids:
            cell = cells[i]
            skin = skin_colour(cell)
            rgbs = [bake_mesh_face(o, cell, i, skin, size)
                    for o, size in zip(meshes, (args.tex, args.tex // 2))]
            assign_textures(meshes, rgbs, f'{i:02d}', args.out)
            if not (args.compare or args.sheet):
                continue
            baked = render_views(sc, co, frames['head'], args.render, tmp, f'bake_{i:02d}', views)
            row = {'face': i, 'original': cell, 'baked': baked}
            if args.compare:
                painted_path = os.path.join(args.art, f'head_face_{i:02d}.png')
                if not os.path.exists(painted_path):
                    raise SystemExit(f'missing painted head {painted_path}')
                paint = wp.load_paint(painted_path)
                head_cache = {o.name: np.ones(len(o.data.vertices), np.float32) for o in meshes}
                rgbs = [wp.bake_mesh(o, (None, paint, None), frames, args.tex, head_cache) for o in meshes]
                assign_textures(meshes, rgbs, f'painted_{i:02d}', tmp)
                row['painted'] = render_views(sc, co, frames['head'], args.render, tmp, f'painted_{i:02d}', views)
            rows.append(row)
            print('BAKED', i)

        if args.compare:
            sheet = compose_compare(rows, args.render, views)
            wp.write_png(args.compare, np.flipud(sheet), 'bake_compare')
            print('WROTE', args.compare)
        if args.sheet:
            sheet = compose_sheet(rows, args.sheet_tile, views)
            wp.write_png(args.sheet, np.flipud(sheet), 'bake_all')
            print('WROTE', args.sheet)
    finally:
        for f in os.listdir(tmp):
            os.remove(os.path.join(tmp, f))
        os.rmdir(tmp)


if __name__ == '__main__':
    main()
    sys.stdout.flush()
    os._exit(0)  # Blender can hang on shutdown without an audio server
