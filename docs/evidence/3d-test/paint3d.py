import sys, numpy as np, trimesh
from PIL import Image
from scipy import ndimage as nd
glb, png, out = sys.argv[1:4]
m = trimesh.load(glb, force='mesh')
im = np.array(Image.open(png).convert('RGBA')).astype(np.float32)
p3 = im[..., :3]; fg = nd.binary_erosion((im[..., 3] > 0) & ~((p3[..., 1] > p3[..., 0] + 20) & (p3[..., 1] > p3[..., 2] + 20)), iterations=4)
ys, xs = np.nonzero(im[..., 3] > 0); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
# fill background with nearest painted pixel so edge samples stay on-body
idx = nd.distance_transform_edt(~fg, return_distances=False, return_indices=True)
rgb = im[..., :3][idx[0], idx[1]]
v = m.vertices; b = m.bounds
u = (v[:, 0] - b[0, 0]) / (b[1, 0] - b[0, 0]); w = (b[1, 1] - v[:, 1]) / (b[1, 1] - b[0, 1])
px = np.clip((x0 + u * (x1 - x0)).astype(int), 0, im.shape[1] - 1)
py = np.clip((y0 + w * (y1 - y0)).astype(int), 0, im.shape[0] - 1)
col = rgb[py, px]
# back-facing vertices: darken slightly so the back reads as a back
back = m.vertex_normals[:, 2] < -0.2
col[back] *= 0.82
m.visual = trimesh.visual.ColorVisuals(m, vertex_colors=np.c_[col.clip(0, 255), np.full(len(col), 255)].astype(np.uint8))
m.export(out); print('ok', len(m.vertices))
