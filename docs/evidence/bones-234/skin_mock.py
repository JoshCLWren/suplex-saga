"""Mock-up: bend one painted wrestler with bones by stretching the painting (mesh skinning). Not game code."""
import sys
import numpy as np
import cv2

src_path, out_path = sys.argv[1], sys.argv[2]
img = cv2.imread(src_path)[:768, :768].copy()
H, W = img.shape[:2]
bg = np.array([255, 0, 255], np.uint8)  # BGR magenta

# bones: (joint, tip). Static bones keep the body where it is.
B = {
    'spine': ((400, 470), (400, 240)),
    'pecR': ((400, 300), (465, 320)),
    'hipR': ((400, 440), (430, 455)),
    'armL': ((300, 290), (330, 380)),
    'handL': ((330, 380), (370, 370)),
    'legL': ((330, 480), (250, 560)),
    'shinL': ((250, 560), (215, 690)),
    'upperR': ((486, 300), (497, 388)),
    'foreR': ((497, 388), (590, 340)),
    'thighR': ((425, 470), (478, 540)),
    'shinR': ((478, 540), (472, 655)),
    'footR': ((472, 655), (530, 688)),
}
parent = {'foreR': 'upperR', 'shinR': 'thighR', 'footR': 'shinR'}
# local turns in degrees (negative = counter-clockwise on screen)
turn = {'upperR': -75, 'foreR': -35, 'thighR': -40, 'shinR': 55, 'footR': -10}


def rot(deg, about):
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    ax, ay = about
    return np.array([[c, -s, ax - c * ax + s * ay], [s, c, ay - s * ax - c * ay], [0, 0, 1]])


world = {}
for name in B:
    m = np.eye(3)
    chain = [name]
    while chain[-1] in parent:
        chain.append(parent[chain[-1]])
    for b in reversed(chain):  # parent first
        joint = np.array([*B[b][0], 1.0])
        jx, jy = (m @ joint)[:2]
        m = rot(turn.get(b, 0), (jx, jy)) @ m
    world[name] = m


def seg_dist(p, a, b):
    a, b = np.array(a, float), np.array(b, float)
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - (a + t[:, None] * ab), axis=1)


step = 6
xs, ys = np.meshgrid(np.arange(0, W + 1, step), np.arange(0, H + 1, step))
pts = np.stack([xs.ravel(), ys.ravel()], 1).astype(float)
names = list(B)
d = np.stack([seg_dist(pts, *B[n]) for n in names], 1)
# hard ownership by nearest bone, then blend only inside a small disk around each joint
w = np.zeros_like(d)
w[np.arange(len(pts)), d.argmin(1)] = 1
R = float(sys.argv[3]) if len(sys.argv) > 3 else 14.0
for child, par in list(parent.items()) + [('upperR', 'spine'), ('thighR', 'spine')]:
    j = np.array(B[child][0], float)
    r = np.linalg.norm(pts - j, axis=1)
    near = (r < R) & ((w[:, names.index(child)] > 0) | (w[:, names.index(par)] > 0))
    t = 0.5 + 0.5 * (1 - r[near] / R) * 0  # equal share at the joint centre
    k = np.clip(r[near] / R, 0, 1)
    ci, pi = names.index(child), names.index(par)
    own_child = w[near, ci] > 0
    wc = np.where(own_child, 0.5 + 0.5 * k, 0.5 - 0.5 * k)
    w[near] = 0
    w[near, ci] = wc
    w[near, pi] = 1 - wc
moved = np.zeros_like(pts)
ph = np.c_[pts, np.ones(len(pts))]
for i, n in enumerate(names):
    moved += w[:, [i]] * (ph @ world[n].T)[:, :2]
moving = w[:, [names.index(n) for n in turn]].sum(1)

out = np.full_like(img, bg)
gw, gh = xs.shape[1], xs.shape[0]
tris = []
for r in range(gh - 1):
    for c in range(gw - 1):
        i = r * gw + c
        for tri in ((i, i + 1, i + gw), (i + 1, i + gw + 1, i + gw)):
            tris.append(tri)
tris.sort(key=lambda t: moving[list(t)].mean())
mag = np.all(img == bg, 2) | ((img[:, :, 0] > 200) & (img[:, :, 2] > 200) & (img[:, :, 1] < 60))
for t in tris:
    s = pts[list(t)].astype(np.float32)
    dpt = moved[list(t)].astype(np.float32)
    x0, y0 = np.floor(s.min(0)).astype(int)
    x1, y1 = np.ceil(s.max(0)).astype(int) + 1
    x0, y0 = max(x0, 0), max(y0, 0)
    x1, y1 = min(x1, W), min(y1, H)
    if x1 <= x0 or y1 <= y0 or mag[y0:y1, x0:x1].all():
        continue
    X0, Y0 = np.floor(dpt.min(0)).astype(int) - 1
    X1, Y1 = np.ceil(dpt.max(0)).astype(int) + 2
    X0, Y0, X1, Y1 = max(X0, 0), max(Y0, 0), min(X1, W), min(Y1, H)
    if X1 <= X0 or Y1 <= Y0:
        continue
    M = cv2.getAffineTransform(s, (dpt - [X0, Y0]).astype(np.float32))
    warped = cv2.warpAffine(img, M, (X1 - X0, Y1 - Y0), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(255, 0, 255))
    keepm = cv2.warpAffine((~mag).astype(np.uint8) * 255, M, (X1 - X0, Y1 - Y0), flags=cv2.INTER_NEAREST)
    tri_mask = np.zeros((Y1 - Y0, X1 - X0), np.uint8)
    cv2.fillConvexPoly(tri_mask, np.round(dpt - [X0, Y0]).astype(np.int32), 255)
    sel = (tri_mask > 0) & (keepm > 0)
    out[Y0:Y1, X0:X1][sel] = warped[sel]

side = np.full((768, 768 * 2 + 20, 3), 40, np.uint8)
side[:, :768] = img
side[:, 788:] = out
cv2.imwrite(out_path, side)
cv2.imwrite(out_path.replace('.png', '_bent.png'), out)
