"""Wrap four-view paintings onto the Quaternius wrestler.

The image painter gets a grey pattern on magenta, one view per side
(front, left, back, right), paints over it, and this script projects the
paint back onto the mesh and writes a textured GLB.

  blender -b -P tools/blender/wrap_paint.py -- --pattern head --out head_pattern.png
  blender -b -P tools/blender/wrap_paint.py -- --pattern body --out body_pattern.png
  blender -b -P tools/blender/wrap_paint.py -- --head head.png --hair hair.png \\
      --body body.png --out wrestler.glb --check check.png

Head and hair paintings use the head pattern (3072x768, four 768 cells in a row).
Body paintings use the body pattern (3072x3072, four 1536 cells in a 2x2 grid).
Head and body are combined at the neck; hair is overlaid on the head wherever
the hair painting is not pure green (#00FF00 means no hair there).
"""

import argparse
import math
import os
import tempfile

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
MODEL = os.path.join(ROOT, 'assets', '3d', 'quaternius', 'body', 'Superhero_Male_FullBody.gltf')
ANGLES = [0, 90, 180, 270]  # front, left, back, right
HEAD_GROUPS = {'head', 'neck', 'neck_01'}
MAGENTA = np.array([1.0, 0.0, 1.0], dtype=np.float32)
GREY = np.array([0.55, 0.55, 0.55], dtype=np.float32)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_model(path=MODEL):
    reset()
    bpy.ops.import_scene.gltf(filepath=path)
    for o in list(bpy.context.scene.objects):
        if o.name.startswith('Icosphere'):
            bpy.data.objects.remove(o, do_unlink=True)
    arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    return arm, meshes


def head_weights(o):
    names = {g.index: g.name.lower() for g in o.vertex_groups}
    out = []
    for v in o.data.vertices:
        w = sum(x.weight for x in v.groups if names.get(x.group, '') in HEAD_GROUPS)
        out.append(min(1.0, w))
    return np.array(out, dtype=np.float32)


def keep_head_meshes(meshes):
    """Delete every vertex outside the head/neck, as the head pattern did."""
    import bmesh

    for o in meshes:
        keep = {v.index for v in o.data.vertices if any(
            o.vertex_groups[w.group].name.lower() in HEAD_GROUPS and w.weight > 0.4
            for w in v.groups)}
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.verts.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in keep], context='VERTS')
        bm.to_mesh(o.data)
        bm.free()


def bounds(meshes):
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        pts += [ev.matrix_world @ v.co for v in me.vertices]
        ev.to_mesh_clear()
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    return lo, hi


def read_png(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(h, w, 4)


def write_png(path, rgb, name='image'):
    h, w = rgb.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.colorspace_settings.name = 'sRGB'
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(rgb, 0.0, 1.0)
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = os.path.abspath(path)
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


def render_views(meshes, ctr, ortho, dist, res, tmp):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('PatternCam')
    cam.type = 'ORTHO'
    cam.ortho_scale = ortho
    co = bpy.data.objects.new('PatternCam', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'STUDIO'
    sc.display.shading.color_type = 'SINGLE'
    sc.display.shading.single_color = (0.6, 0.6, 0.6)
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x = sc.render.resolution_y = res
    out = []
    for i, angle in enumerate(ANGLES):
        r = math.radians(angle)
        d = Vector((math.sin(r), -math.cos(r), 0))
        co.location = ctr + d * dist
        co.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        path = os.path.join(tmp, f'v{i}.png')
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
        out.append(read_png(path))
    bpy.data.objects.remove(co, do_unlink=True)
    return out


def pattern_frame(kind, meshes):
    if kind in ('head', 'hair'):
        keep_head_meshes(meshes)
        lo, hi = bounds(meshes)
        ctr, size = (lo + hi) / 2, max(hi - lo)
        return ctr, size * 1.2, size * 4, 768, 4
    lo, hi = bounds(meshes)
    ctr = (lo + hi) / 2
    return ctr, max(hi - lo) * 1.08, 10, 1536, 2


def sheet(views, res, cols, rows):
    out = np.zeros((rows * res, cols * res, 3), dtype=np.float32)
    for i, rgba in enumerate(views):
        col, row_from_top = i % cols, i // cols
        row0 = (rows - 1 - row_from_top) * res
        a = rgba[..., 3:4]
        rgb = rgba[..., :3] * a + MAGENTA * (1.0 - a)
        out[row0:row0 + res, col * res:(col + 1) * res] = rgb
    return out


def render_pattern(kind, out_path, model):
    _, meshes = import_model(model)
    ctr, ortho, dist, res, cols = pattern_frame(kind, meshes)
    tmp = tempfile.mkdtemp(prefix='wrap_pattern_')
    try:
        views = render_views(meshes, ctr, ortho, dist, res, tmp)
    finally:
        for f in os.listdir(tmp):
            os.remove(os.path.join(tmp, f))
        os.rmdir(tmp)
    rows = 4 // cols
    write_png(out_path, sheet(views, res, cols, rows), f'{kind}_pattern')
    print('PATTERN', kind, out_path)


# ---- wrapping ------------------------------------------------------------


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def dilate(rgb, valid, passes=6):
    """Fill background pixels from nearby painted pixels so edges do not bleed magenta."""
    rgb = rgb.copy()
    known = valid.copy()
    for _ in range(passes):
        if known.all():
            break
        acc = np.zeros_like(rgb)
        cnt = np.zeros(known.shape, dtype=np.float32)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy == 0 and dx == 0:
                    continue
                sk = np.zeros_like(known)
                sr = np.zeros_like(rgb)
                ys = slice(max(0, dy), known.shape[0] + min(0, dy))
                xs = slice(max(0, dx), known.shape[1] + min(0, dx))
                yd = slice(max(0, -dy), known.shape[0] + min(0, -dy))
                xd = slice(max(0, -dx), known.shape[1] + min(0, -dx))
                sk[yd, xd] = known[ys, xs]
                sr[yd, xd] = rgb[ys, xs]
                acc += sr * sk[..., None]
                cnt += sk
        new = (~known) & (cnt > 0)
        if not new.any():
            break
        rgb[new] = acc[new] / cnt[new, None]
        known |= new
    if (~known).any():
        rgb[~known] = rgb[known].mean(0) if known.any() else 0.5
    return rgb


def load_paint(path):
    """Split a painted sheet into four view cells, row 0 at the bottom."""
    px = read_png(path)
    h, w = px.shape[:2]
    if w > h * 2 and w % 4 == 0:
        cw, ch, cells = w // 4, h, [px[:, i * (w // 4):(i + 1) * (w // 4)] for i in range(4)]
    elif w == h and w % 2 == 0:
        cw = ch = w // 2
        cells = []
        for i in range(4):
            col, row_from_top = i % 2, i // 2
            row0 = (1 - row_from_top) * ch
            cells.append(px[row0:row0 + ch, col * cw:(col + 1) * cw])
    else:
        raise SystemExit(f'paint {path}: expected 4 views in a row or a 2x2 grid, got {w}x{h}')
    out = []
    for cell in cells:
        rgb = cell[..., :3].astype(np.float32)
        alpha = cell[..., 3]
        bg = (alpha < 0.5) | ((rgb[..., 0] > 0.7) & (rgb[..., 2] > 0.7) & (rgb[..., 1] < 0.4))
        rgb = dilate(rgb, ~bg)
        gm = rgb[..., 1] - np.maximum(rgb[..., 0], rgb[..., 2])
        hair = np.clip((0.30 - gm) / 0.15, 0.0, 1.0).astype(np.float32)
        out.append({'rgb': rgb, 'hair': hair, 'w': cw, 'h': ch})
    return out


def view_frames(kind, meshes):
    """Camera frame for a piece: (centre, ortho_scale)."""
    if kind in ('head', 'hair'):
        weights = [head_weights(o) for o in meshes]
        pts = []
        for o, w in zip(meshes, weights):
            mw = o.matrix_world
            pts += [mw @ v.co for v in o.data.vertices if w[v.index] > 0.4]
        lo = Vector([min(p[i] for p in pts) for i in range(3)])
        hi = Vector([max(p[i] for p in pts) for i in range(3)])
        ctr, size = (lo + hi) / 2, max(hi - lo)
        return ctr, size * 1.2
    lo, hi = bounds(meshes)
    return (lo + hi) / 2, max(hi - lo) * 1.08


def view_basis(angle):
    r = math.radians(angle)
    d = np.array([math.sin(r), -math.cos(r), 0.0], dtype=np.float32)
    right = np.array([math.cos(r), math.sin(r), 0.0], dtype=np.float32)
    up = np.array([0.0, 0.0, 1.0], dtype=np.float32)
    return d, right, up


def sample_bilinear(img, x, y):
    h, w = img.shape[:2]
    x = np.clip(x, 0.0, w - 1.0)
    y = np.clip(y, 0.0, h - 1.0)
    x0 = np.floor(x).astype(np.int32)
    y0 = np.floor(y).astype(np.int32)
    x1 = np.minimum(x0 + 1, w - 1)
    y1 = np.minimum(y0 + 1, h - 1)
    fx = (x - x0)
    fy = (y - y0)
    if img.ndim == 3:
        fx, fy = fx[:, None], fy[:, None]
    c00, c10 = img[y0, x0], img[y0, x1]
    c01, c11 = img[y1, x0], img[y1, x1]
    return (c00 * (1 - fx) + c10 * fx) * (1 - fy) + (c01 * (1 - fx) + c11 * fx) * fy


def sample_piece(paint, frame, P, N, hair=False):
    ctr, ortho = frame
    Pn = (P - np.array([ctr.x, ctr.y, ctr.z], dtype=np.float32)) / ortho
    weights, colors, alphas = [], [], []
    for i, angle in enumerate(ANGLES):
        d, right, up = view_basis(angle)
        u = 0.5 + Pn @ right
        v = 0.5 + Pn @ up
        cell = paint[i]
        x = u * cell['w'] - 0.5
        y = v * cell['h'] - 0.5
        rgb = sample_bilinear(cell['rgb'], x, y)
        colors.append(rgb)
        facing = np.clip(N @ d, 0.0, None) ** 2
        inside = (u >= 0) & (u <= 1) & (v >= 0) & (v <= 1)
        wgt = facing * inside
        weights.append(wgt)
        if hair:
            alphas.append(sample_bilinear(cell['hair'], x, y))
    W = np.stack(weights)
    top = np.clip(N[:, 2], 0.0, None) * 0.03
    W += top
    total = W.sum(0)
    bad = total < 1e-9
    W[:, bad] = 0.25
    total = W.sum(0)
    W /= total
    col = sum(W[i][:, None] * colors[i] for i in range(4))
    if not hair:
        return col, None
    # Top-facing scalp has no single facing view, so take the strongest hair mask
    # instead of averaging it away between front/back and thin side views.
    A = np.max(np.stack(alphas), axis=0)
    Aw = sum(W[i] * alphas[i] for i in range(4))
    Ah = sum((W[i] * alphas[i])[:, None] * colors[i] for i in range(4))
    col = np.where(Aw[:, None] > 1e-5, Ah / np.maximum(Aw, 1e-5)[:, None], col)
    return col, A


def bake_mesh(o, paints, frames, size, head_cache, head_only=False):
    me = o.data
    mw = o.matrix_world
    nmat = mw.to_3x3().inverted_safe().transposed()
    vp = np.array([tuple(mw @ v.co) for v in me.vertices], dtype=np.float32)
    vn = np.array([tuple((nmat @ v.normal).normalized()) for v in me.vertices], dtype=np.float32)
    hm = head_cache.get(o.name)
    if hm is None:
        hm = head_weights(o)
        head_cache[o.name] = hm
    head_v = smoothstep(0.35, 0.55, hm).astype(np.float32)
    uv_layer = me.uv_layers.active or me.uv_layers[0]
    me.calc_loop_triangles()

    ps, ns, ms, idxs = [], [], [], []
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
        nrm = a * vn[vids[0]] + b * vn[vids[1]] + c * vn[vids[2]]
        nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-8)
        ns.append(nrm.astype(np.float32))
        ms.append((a[:, 0] * head_v[vids[0]] + b[:, 0] * head_v[vids[1]]
                   + c[:, 0] * head_v[vids[2]]).astype(np.float32))
        idxs.append((iy * size + ix).astype(np.int64))
    if not ps:
        return np.full((size, size, 3), 0.5, dtype=np.float32)

    P = np.concatenate(ps)
    N = np.concatenate(ns)
    M = np.ones(len(P), dtype=np.float32) if head_only else np.concatenate(ms)
    idx = np.concatenate(idxs)
    colors = np.empty((len(P), 3), dtype=np.float32)
    body_paint, head_paint, hair_paint = paints
    step = 120000
    for s in range(0, len(P), step):
        e = min(s + step, len(P))
        p, n, m = P[s:e], N[s:e], M[s:e]
        body_col = (sample_piece(body_paint, frames['body'], p, n)[0]
                    if body_paint else np.tile(GREY, (e - s, 1)))
        if head_paint:
            head_col = sample_piece(head_paint, frames['head'], p, n)[0]
        else:
            head_col = body_col
        col = body_col * (1.0 - m[:, None]) + head_col * m[:, None]
        if hair_paint:
            hc, ha = sample_piece(hair_paint, frames['head'], p, n, hair=True)
            a = (ha * m).astype(np.float32)
            col = col * (1.0 - a[:, None]) + hc * a[:, None]
        colors[s:e] = col
    canvas = np.zeros((size, size, 4), dtype=np.float32)
    flat = canvas.reshape(-1, 4)
    flat[idx] = np.concatenate([np.clip(colors, 0, 1), np.ones((len(colors), 1), np.float32)], axis=1)
    known = flat[:, 3] > 0
    rgb = dilate(flat[:, :3].reshape(size, size, 3), known.reshape(size, size), passes=10)
    return rgb


def make_material(name, image_path):
    """Unlit textured material: the image feeds the surface, so glTF exports KHR_materials_unlit."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    tex = nt.nodes.new('ShaderNodeTexImage')
    img = bpy.data.images.load(image_path, check_existing=False)
    img.colorspace_settings.name = 'sRGB'
    img.pack()
    tex.image = img
    nt.links.new(tex.outputs['Color'], out.inputs['Surface'])
    return mat


def export_glb(arm, meshes, out_path, paints, frames):
    head_cache = {}
    tmp = tempfile.mkdtemp(prefix='wrap_tex_')
    try:
        for o in meshes:
            size = 2048 if len(o.data.vertices) > 2000 else 512
            rgb = bake_mesh(o, paints, frames, size, head_cache)
            tex_path = os.path.join(tmp, o.name.replace('.', '_') + '.png')
            write_png(tex_path, rgb, o.name + '_paint')
            mat = make_material(o.name + '_paint', tex_path)
            o.data.materials.clear()
            o.data.materials.append(mat)
            for p in o.data.polygons:
                p.material_index = 0
        bpy.ops.object.select_all(action='DESELECT')
        for o in meshes:
            o.select_set(True)
        arm.select_set(True)
        bpy.context.view_layer.objects.active = arm
        bpy.ops.export_scene.gltf(
            filepath=out_path,
            export_format='GLB',
            use_selection=True,
            export_yup=True,
            export_apply=False,
            export_animations=False,
        )
    finally:
        for f in os.listdir(tmp):
            os.remove(os.path.join(tmp, f))
        os.rmdir(tmp)
    print('WROTE', out_path, os.path.getsize(out_path))


CHECK_VIEWS = {'front': 0, 'side': 90, 'back': 180, 'right': 270, 'three-quarter': 35}
CHECK_BG = np.array([0.93, 0.93, 0.93], dtype=np.float32)


def check_scene(glb_path):
    reset()
    bpy.ops.import_scene.gltf(filepath=glb_path)
    for o in list(bpy.context.scene.objects):
        if o.name.startswith('Icosphere'):
            bpy.data.objects.remove(o, do_unlink=True)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('CheckCam')
    cam.type = 'ORTHO'
    co = bpy.data.objects.new('CheckCam', cam)
    sc.collection.objects.link(co)
    sc.camera = co
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'FLAT'
    sc.display.shading.color_type = 'TEXTURE'
    sc.display.shading.show_shadows = False
    sc.display.shading.show_cavity = False
    sc.display.shading.show_specular_highlight = False
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    return sc, co, meshes


def render_angle(sc, co, ctr, ortho, angle, res, tmp, name):
    sc.camera.data.ortho_scale = ortho
    r = math.radians(angle)
    d = Vector((math.sin(r), -math.cos(r), 0))
    co.location = ctr + d * 10
    co.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    sc.render.resolution_x = sc.render.resolution_y = res
    path = os.path.join(tmp, name + '.png')
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return read_png(path)


def render_check(glb_path, out_path):
    sc, co, meshes = check_scene(glb_path)
    lo, hi = bounds(meshes)
    ctr, size = (lo + hi) / 2, max(hi - lo)
    ortho, res = size * 1.2, 768
    tmp = tempfile.mkdtemp(prefix='wrap_check_')
    views = []
    try:
        for i, angle in enumerate(ANGLES):
            views.append(render_angle(sc, co, ctr, ortho, angle, res, tmp, f'c{i}'))
    finally:
        for f in os.listdir(tmp):
            os.remove(os.path.join(tmp, f))
        os.rmdir(tmp)
    out = np.zeros((2 * res, 2 * res, 3), dtype=np.float32)
    for i, rgba in enumerate(views):
        col, row_from_top = i % 2, i // 2
        row0 = (1 - row_from_top) * res
        a = rgba[..., 3:4]
        out[row0:row0 + res, col * res:(col + 1) * res] = rgba[..., :3] * a + CHECK_BG * (1 - a)
    write_png(out_path, out, 'check')
    print('CHECK', out_path)


def render_check_views(glb_path, out_dir, names, frames, frame_kind, prefix='check'):
    sc, co, meshes = check_scene(glb_path)
    if frame_kind == 'head':
        ctr, ortho = frames['head']
    else:
        lo, hi = bounds(meshes)
        ctr, size = (lo + hi) / 2, max(hi - lo)
        ortho = size * 1.2
    res = 1024
    os.makedirs(out_dir, exist_ok=True)
    tmp = tempfile.mkdtemp(prefix='wrap_views_')
    try:
        for name in names:
            rgba = render_angle(sc, co, ctr, ortho, CHECK_VIEWS[name], res, tmp, name)
            a = rgba[..., 3:4]
            rgb = rgba[..., :3] * a + CHECK_BG * (1 - a)
            path = os.path.join(out_dir, f'{prefix}_{name.replace("-", "_")}.png')
            write_png(path, rgb, f'{prefix}_{name}')
            print('RENDER', path)
    finally:
        for f in os.listdir(tmp):
            os.remove(os.path.join(tmp, f))
        os.rmdir(tmp)


def remove_eyebrows(meshes):
    """Drop the model's separate eyebrow mesh: the head painting carries the brows."""
    out = []
    for o in meshes:
        if 'eyebrow' in o.name.lower():
            bpy.data.objects.remove(o, do_unlink=True)
        else:
            out.append(o)
    return out


def main():
    argv = os.sys.argv[os.sys.argv.index('--') + 1:] if '--' in os.sys.argv else []
    ap = argparse.ArgumentParser(description='Render four-view patterns and wrap paintings onto the wrestler.')
    ap.add_argument('--model', default=MODEL)
    ap.add_argument('--pattern', choices=['head', 'hair', 'body', 'all'])
    ap.add_argument('--head')
    ap.add_argument('--hair')
    ap.add_argument('--body')
    ap.add_argument('--out', required=True)
    ap.add_argument('--check')
    ap.add_argument('--check-dir')
    ap.add_argument('--check-views', default='front,side,three-quarter')
    ap.add_argument('--check-frame', choices=['head', 'body'])
    ap.add_argument('--check-prefix', default='check')
    args = ap.parse_args(argv)

    if args.pattern:
        if args.pattern == 'all':
            os.makedirs(args.out, exist_ok=True)
            for kind in ('head', 'body'):
                render_pattern(kind, os.path.join(args.out, kind + '_pattern.png'), args.model)
        else:
            render_pattern(args.pattern, args.out, args.model)
        return

    if not (args.head or args.body or args.hair):
        ap.error('give --pattern, or at least one of --head, --hair, --body')
    _, meshes = import_model(args.model)
    frames = {'head': view_frames('head', meshes), 'body': view_frames('body', meshes)}
    meshes = remove_eyebrows(meshes)
    paints = (
        load_paint(args.body) if args.body else None,
        load_paint(args.head) if args.head else None,
        load_paint(args.hair) if args.hair else None,
    )
    out = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
    arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    export_glb(arm, meshes, out, paints, frames)
    if args.check or not args.check_dir:
        check = os.path.abspath(args.check) if args.check else os.path.splitext(out)[0] + '_check.png'
        render_check(out, check)
    if args.check_dir:
        names = [n.strip() for n in args.check_views.split(',') if n.strip()]
        bad = [n for n in names if n not in CHECK_VIEWS]
        if bad:
            ap.error('unknown check view: ' + ', '.join(bad))
        frame_kind = args.check_frame or ('body' if args.body else 'head')
        render_check_views(out, os.path.abspath(args.check_dir), names, frames, frame_kind, args.check_prefix)


if __name__ == '__main__':
    main()
