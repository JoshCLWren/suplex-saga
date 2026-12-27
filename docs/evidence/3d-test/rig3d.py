# Thins the mesh, places joints from painting coordinates, computes skin weights (4 per vertex).
import sys, json, numpy as np, trimesh, fast_simplification
from scipy.sparse import coo_matrix
src, out_glb, out_rig = sys.argv[1:4]
m = trimesh.load(src, force='mesh', process=False)
m.merge_vertices(); m.update_faces(m.unique_faces()); m.update_faces(m.nondegenerate_faces()); m.remove_unreferenced_vertices()
pts, fcs = fast_simplification.simplify(m.vertices.astype(np.float32), m.faces.astype(np.int32), target_reduction=1 - 36000 / len(m.faces))
m = trimesh.Trimesh(pts, fcs, process=True); m.export(out_glb)
v = m.vertices; b = m.bounds
X0, X1, Y0, Y1 = 90, 307, 104, 360  # painting bbox (doll cell px)
def to3(x, y): return (b[0, 0] + (x - X0) / (X1 - X0) * (b[1, 0] - b[0, 0]), b[1, 1] - (y - Y0) / (Y1 - Y0) * (b[1, 1] - b[0, 1]))
# name: (parent, x, y, depth) depth: 'mid' = middle of the body there, 'front' = front-most layer (arm before belly)
J = {
 'pelvis': (None, 187, 222, 'mid'), 'spine': ('pelvis', 191, 196, 'mid'), 'chest': ('spine', 194, 160, 'mid'), 'neck': ('chest', 196, 118, 'mid'),
 'shoulder_l': ('chest', 142, 150, 'mid'), 'elbow_l': ('shoulder_l', 114, 188, 'mid'), 'wrist_l': ('elbow_l', 152, 187, 'front'), 'hand_l': ('wrist_l', 180, 190, 'front'),
 'shoulder_r': ('chest', 240, 150, 'mid'), 'elbow_r': ('shoulder_r', 250, 197, 'mid'), 'wrist_r': ('elbow_r', 272, 184, 'mid'), 'hand_r': ('wrist_r', 292, 168, 'mid'),
 'hip_l': ('pelvis', 162, 232, 'mid'), 'knee_l': ('hip_l', 140, 280, 'mid'), 'ankle_l': ('knee_l', 120, 332, 'mid'), 'toe_l': ('ankle_l', 100, 350, 'mid'),
 'hip_r': ('pelvis', 214, 236, 'mid'), 'knee_r': ('hip_r', 246, 264, 'mid'), 'ankle_r': ('knee_r', 232, 336, 'mid'), 'toe_r': ('ankle_r', 266, 346, 'mid'),
}
names = list(J); P = {}
for n in names:
    par, x, y, d = J[n]; X, Y = to3(x, y)
    near = np.hypot(v[:, 0] - X, v[:, 1] - Y) < 0.025 * (b[1, 1] - b[0, 1])
    zs = v[near, 2] if near.any() else v[:, 2]
    if d == 'front': zs = np.sort(zs)[-max(1, len(zs) // 4):]  # the forearm lying in front of the belly
    P[n] = [float(X), float(Y), float((zs.min() + zs.max()) / 2 if d == 'mid' else zs.mean() - 0.01)]
# legs: snap x/z to the middle of the actual leg at that height (the 3D legs sit a little off the painting)
H = b[1, 1] - b[0, 1]
for nme in ('knee_l', 'ankle_l', 'knee_r', 'ankle_r', 'toe_l', 'toe_r'):
    X, Y, Z = P[nme]
    sl = np.abs(v[:, 1] - Y) < 0.015 * H
    cand = v[sl]; near = cand[np.abs(cand[:, 0] - X) < 0.12 * (b[1, 0] - b[0, 0])]
    if len(near) > 10:
        c = near[np.abs(near[:, 0] - np.median(near[:, 0])) < 0.08 * (b[1, 0] - b[0, 0])]
        P[nme] = [float(c[:, 0].mean()), Y, float((c[:, 2].min() + c[:, 2].max()) / 2)]
# bones = segments joint -> first child (end joints get a short stub)
kids = {n: [c for c in names if J[c][0] == n] for n in names}
segs = []
for i, n in enumerate(names):
    a = np.array(P[n]); c = np.array(P[kids[n][0]]) if kids[n] else a + (a - np.array(P[J[n][0]])) * 0.3
    segs.append((a, c))
def segdist(p, a, c):
    ab = c - a; t = np.clip(((p - a) @ ab) / max(1e-9, ab @ ab), 0, 1); return np.linalg.norm(p - (a + t[:, None] * ab), axis=1)
D = np.stack([segdist(v, a, c) for a, c in segs], 1)
# a vertex follows only bones close to its nearest one; the pelvis/spine/chest share the trunk smoothly
near = D.min(1, keepdims=True)
W = np.where(D <= near * 1.6 + 0.004, 1.0 / (D + 1e-3) ** 4, 0)
# smooth over the surface so joints bend instead of crease
e = m.edges_unique; n = len(v)
A = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
W = W / W.sum(1, keepdims=True)
deg = np.maximum(1, np.asarray(A.sum(1)))
for _ in range(6): W = 0.5 * W + 0.5 * (A @ W) / deg
idx = np.argsort(-W, 1)[:, :4]; wt = np.take_along_axis(W, idx, 1); wt /= wt.sum(1, keepdims=True)
json.dump({'names': names, 'parents': [names.index(J[k][0]) if J[k][0] else -1 for k in names], 'pos': [P[k] for k in names],
           'skinIndex': idx.astype(int).ravel().tolist(), 'skinWeight': np.round(wt, 4).ravel().tolist()}, open(out_rig, 'w'))
print('verts', n, 'faces', len(m.faces)); print({k: [round(c, 3) for c in P[k]] for k in ('pelvis', 'shoulder_r', 'wrist_l', 'knee_l')})
