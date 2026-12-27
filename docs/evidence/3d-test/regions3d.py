import sys, json, numpy as np, trimesh
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
glb, art, mask, out = sys.argv[1:5]
m = trimesh.load(glb, force='mesh')
a = np.array(Image.open(art).convert('RGBA')).astype(int); lab = np.array(Image.open(mask)).astype(int)
fg = a[..., 3] > 0
ys, xs = np.nonzero(fg); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
known = nd.binary_erosion(lab > 0, iterations=3)
idx = nd.distance_transform_edt(~known, return_distances=False, return_indices=True)
full = lab[idx[0], idx[1]]
# one flat colour per region: median of the painting's pixels in that region (a mid tone)
pal = {}
for code in (40, 80, 120, 160, 200):
    px = a[(lab == code) & fg][:, :3]
    if len(px): pal[code] = np.median(px, 0).tolist()
v = m.vertices; b = m.bounds
u = (v[:, 0] - b[0, 0]) / (b[1, 0] - b[0, 0]); w = (b[1, 1] - v[:, 1]) / (b[1, 1] - b[0, 1])
px = np.clip((x0 + u * (x1 - x0)).round().astype(int), 0, lab.shape[1] - 1)
py = np.clip((y0 + w * (y1 - y0)).round().astype(int), 0, lab.shape[0] - 1)
L = full[py, px]
# smooth labels over the mesh: majority of neighbours, a few rounds
codes = np.array(sorted(pal)); onehot = (L[:, None] == codes[None]).astype(float)
e = m.edges_unique; n = len(v)
A = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
for _ in range(6): onehot = onehot + A @ onehot
L = codes[onehot.argmax(1)]
L[v[:, 1] < b[0, 1] + 0.05 * (b[1, 1] - b[0, 1])] = 160
col = np.array([pal[c] for c in L])
m.visual = trimesh.visual.ColorVisuals(m, vertex_colors=np.c_[col, np.full(n, 255)].astype(np.uint8))
m.export(out); print(json.dumps({k: [round(x) for x in c] for k, c in pal.items()}), np.unique(L, return_counts=True))
