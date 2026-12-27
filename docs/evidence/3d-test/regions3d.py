# Labels each vertex with a body region (skin, leg skin, trunks, boots, tape) and a 4-tone ramp per region,
# taken from the painting. Only vertices visible from the front take labels; the rest are filled by diffusion.
import sys, json, numpy as np, trimesh
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
glb, art, mask, out, pal_out = sys.argv[1:6]
m = trimesh.load(glb, force='mesh')
a = np.array(Image.open(art).convert('RGBA')).astype(int); lab = np.array(Image.open(mask)).astype(int)
fg = a[..., 3] > 0
ys, xs = np.nonzero(fg); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
known = nd.binary_erosion(lab > 0, iterations=3)
idx = nd.distance_transform_edt(~known, return_distances=False, return_indices=True)
full = lab[idx[0], idx[1]]
CODES = [40, 80, 120, 160, 200]
# 4-tone ramp per region from the painting: luminance quartile medians, dark to light
ramps = []
for code in CODES:
    px = a[nd.binary_erosion(lab == code, iterations=1) & fg][:, :3].astype(float)
    if len(px) < 20: px = a[(lab == code) & fg][:, :3].astype(float)
    lum = px @ [0.3, 0.59, 0.11]; q = np.quantile(lum, [0, .12, .4, .75, .97])
    ramp = []
    for i in range(4):
        sel = px[(lum >= q[i]) & (lum <= q[i + 1])]
        ramp.append(np.median(sel, 0).round().astype(int).tolist())
    ramp[0] = [round(0.35 * d + 0.65 * 0.8 * l) for d, l in zip(ramp[0], ramp[1])]
    ramps.append(ramp)
json.dump({'codes': CODES, 'ramps': ramps}, open(pal_out, 'w'))
v = m.vertices; b = m.bounds; n = len(v)
u = (v[:, 0] - b[0, 0]) / (b[1, 0] - b[0, 0]); w = (b[1, 1] - v[:, 1]) / (b[1, 1] - b[0, 1])
px_ = np.clip((x0 + u * (x1 - x0)).round().astype(int), 0, lab.shape[1] - 1)
py_ = np.clip((y0 + w * (y1 - y0)).round().astype(int), 0, lab.shape[0] - 1)
# vertex z-buffer seen from the front (+z toward the camera), 2px splats
zb = np.full(lab.shape, -np.inf)
for dx in (-1, 0, 1):
    for dy in (-1, 0, 1):
        np.maximum.at(zb, (np.clip(py_ + dy, 0, lab.shape[0] - 1), np.clip(px_ + dx, 0, lab.shape[1] - 1)), v[:, 2])
depth = b[1, 2] - b[0, 2]
vis = (v[:, 2] >= zb[py_, px_] - 0.015 * depth) & (m.vertex_normals[:, 2] > 0.05)
L0 = full[py_, px_]
onehot = np.zeros((n, len(CODES)))
for i, c in enumerate(CODES): onehot[vis & (L0 == c), i] = 1
e = m.edges_unique
A = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
from scipy.spatial import cKDTree
vi = np.nonzero(vis)[0]; tree = cKDTree(v[vi])
dist, nb = tree.query(v, k=12)
votes = onehot[vi[nb]].sum(1)
H = b[1, 1] - b[0, 1]
for code, reach in ((200, 0.025), (40, None)):
    if reach is None: continue
    ci = CODES.index(code); tv = vi[onehot[vi, ci] > 0]
    if len(tv):
        dt, _ = cKDTree(v[tv]).query(v)
        far = dt > reach * H
        votes[far, ci] = 0
        dead = far & (votes.sum(1) == 0)
        if dead.any():  # fall back to the nearest non-tape visible vertex
            nv = vi[onehot[vi, ci] == 0]; _, j = cKDTree(v[nv]).query(v[dead]); votes[np.nonzero(dead)[0]] = onehot[nv[j]]
cur = np.where(vis[:, None], onehot, votes)
it = 0
for _ in range(4): cur = cur + 0.5 * (A @ cur) / np.maximum(1, A.sum(1).A)  # soften jaggies
ci = CODES.index(200); cur[:, ci] = np.where(cur[:, ci] > 0, cur[:, ci], 0)
L = cur.argmax(1)
L[v[:, 1] < b[0, 1] + 0.05 * (b[1, 1] - b[0, 1])] = CODES.index(160)
# back of the trunks: same band as the front (waistband to crotch), across the pelvis width
ti = CODES.index(120); tv = vis & (L == ti)
if tv.any():
    tx0, tx1 = np.quantile(v[tv, 0], [0.03, 0.97]); cx = v[tv, 0].mean()
    centre = tv & (np.abs(v[:, 0] - cx) < 0.15 * (tx1 - tx0))
    waist = np.quantile(v[tv, 1], 0.97); crotch = np.quantile(v[centre, 1], 0.03) if centre.any() else np.quantile(v[tv, 1], 0.1)
    back = ~vis & (m.vertex_normals[:, 2] < 0.1)
    half = max(1e-6, (tx1 - tx0) / 2)
    legline = crotch + 0.02 * H + 0.09 * H * np.clip(np.abs(v[:, 0] - cx) / half, 0, 1.5)
    band = back & (v[:, 1] <= waist) & (v[:, 1] >= legline)
    L[band & np.isin(L, [CODES.index(40), CODES.index(80), ti])] = ti
    above = back & (v[:, 1] > waist) & (L == ti); L[above] = CODES.index(40)
    below = back & ~band & (L == ti) & (v[:, 1] < legline); L[below] = CODES.index(80)
# region index in the red channel (scaled), for the shader
col = np.zeros((n, 4), np.uint8); col[:, 0] = (L * 40 + 20).astype(np.uint8); col[:, 3] = 255
m.visual = trimesh.visual.ColorVisuals(m, vertex_colors=col)
m.export(out); print('visible', vis.mean().round(2), 'iters', it, np.bincount(L, minlength=5))
