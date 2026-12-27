"""Side-on wrestler from the December 24 parts, and two men in a tie-up with hands placed by two-bone IK."""
import sys, math
import numpy as np
import cv2

P = '/tmp/claude-1000/s/121563066779/scratchpad/parts/'
cache = {}


def load(name):
    if name not in cache:
        cache[name] = cv2.imread(P + name + '.png', cv2.IMREAD_UNCHANGED).astype(np.float32)
    return cache[name]


# facing right. joint = where the part hangs; sockets = where children hang
PARTS = {
    'torso': ('bent4', (52, 6), {'sh': (38, 72), 'shB': (52, 70), 'waist': (84, 200)}),
    'hips': ('hips2', (58, 10), {'hip': (58, 52), 'hipB': (50, 50)}),
    'upper': ('arms1', (32, 28), {'elbow': (32, 116)}),
    'fore': ('arms5', (32, 16), {'wrist': (28, 116)}),
    'hand': ('hands0', (18, 8), {}),
    'thigh': ('legs1', (36, 30), {'knee': (38, 146)}),
    'shin': ('legs5', (32, 22), {'ankle': (30, 140)}),
    'foot': ('feet0', (24, 22), {}),
}

# (bone, part, parent bone, socket, darken) in draw order: far side first
BONES = [
    ('upperB', 'upper', 'torso', 'shB', 0.78),
    ('foreB', 'fore', 'upperB', 'elbow', 0.78),
    ('handB', 'hand', 'foreB', 'wrist', 0.78),
    ('thighB', 'thigh', 'hips', 'hipB', 0.78),
    ('shinB', 'shin', 'thighB', 'knee', 0.78),
    ('footB', 'foot', 'shinB', 'ankle', 0.78),
    ('torso', 'torso', None, None, 1.0),
    ('hips', 'hips', 'torso', 'waist', 1.0),
    ('thigh', 'thigh', 'hips', 'hip', 1.0),
    ('foot', 'foot', 'shin', 'ankle', 1.0),
    ('shin', 'shin', 'thigh', 'knee', 1.0),
    ('upper', 'upper', 'torso', 'sh', 1.0),
    ('hand', 'hand', 'fore', 'wrist', 1.0),
    ('fore', 'fore', 'upper', 'elbow', 1.0),
]
BY = {b[0]: b for b in BONES}


def solve(pose, root):
    world = {}

    def mat(name):
        if name in world:
            return world[name]
        _, part, parent, socket, _ = BY[name]
        jx, jy = PARTS[part][1]
        if parent is None:
            px, py, base = root[0], root[1], 0.0
        else:
            pm = mat(parent)
            sx, sy = PARTS[BY[parent][1]][2][socket]
            px, py = pm @ np.array([sx, sy, 1.0])
            base = math.degrees(math.atan2(pm[1, 0], pm[0, 0]))
        t = math.radians(base + pose.get(name, 0))
        c, s = math.cos(t), math.sin(t)
        R = np.array([[c, -s], [s, c]])
        off = np.array([px, py]) - R @ np.array([jx, jy])
        world[name] = np.hstack([R, off[:, None]])
        return world[name]

    for b in BONES:
        mat(b[0])
    return world


def point(world, bone, socket):
    part = BY[bone][1]
    sx, sy = PARTS[part][2][socket] if socket else PARTS[part][1]
    return world[bone] @ np.array([sx, sy, 1.0])


def seglen(part, socket):
    j = np.array(PARTS[part][1], float)
    return float(np.linalg.norm(np.array(PARTS[part][2][socket], float) - j))


def reach(pose, root, upper, fore, target, bend):
    """Set upper and fore so the wrist lands on target (two-bone IK)."""
    world = solve(pose, root)
    s = point(world, upper, None)
    L1 = seglen('upper', 'elbow')
    L2 = seglen('fore', 'wrist')
    d = target - s
    dist = min(np.linalg.norm(d), L1 + L2 - 1e-3)
    to = math.atan2(d[1], d[0])
    a = math.acos(max(-1, min(1, (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist))))
    phi1 = to - bend * a
    mid = s + L1 * np.array([math.cos(phi1), math.sin(phi1)])
    phi2 = math.atan2(target[1] - mid[1], target[0] - mid[0])
    torso_ang = math.degrees(math.atan2(world['torso'][1, 0], world['torso'][0, 0]))
    out = dict(pose)
    out[upper] = math.degrees(phi1) - 90 - torso_ang
    out[fore] = math.degrees(phi2 - phi1)
    return out


def draw(canvas, pose, root, flip_w=None):
    world = solve(pose, root)
    H, W = canvas.shape[:2]
    for name, part, *_ , dark in BONES:
        img = load(PARTS[part][0]).copy()
        img[..., :3] *= dark
        m = world[name].copy()
        if flip_w is not None:  # mirror the whole man about x = flip_w / 2
            m = np.array([[-1, 0, flip_w], [0, 1, 0]]) @ np.vstack([m, [0, 0, 1]])
        w = cv2.warpAffine(img, m, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
        al = w[..., 3:4] / 255.0
        canvas[..., :3] = canvas[..., :3] * (1 - al) + w[..., :3] * al
        canvas[..., 3:4] = np.maximum(canvas[..., 3:4], w[..., 3:4])


def magenta(c):
    bg = np.zeros_like(c[..., :3]); bg[:] = (255, 0, 255)
    al = c[..., 3:4] / 255.0
    return (bg * (1 - al) + c[..., :3] * al).astype(np.uint8)


def world_mirror(p, flip_w):
    return np.array([flip_w - p[0], p[1]])


if __name__ == '__main__':
    out = sys.argv[1]
    W, H = 900, 760
    # 1: standing side-on
    stand = {'upper': 8, 'fore': -14, 'upperB': -6, 'foreB': -18, 'thigh': -10, 'shin': 8, 'thighB': 10, 'shinB': 4, 'foot': 0}
    c1 = np.zeros((H, W, 4), np.float32)
    draw(c1, stand, (420, 160))
    # 2: tie-up. Attacker faces right at x~330; defender is a mirrored man facing left at x~570.
    lean = {'torso': 14, 'thigh': -28, 'shin': 18, 'thighB': 22, 'shinB': -6}
    att_root, def_root_local = np.array([330.0, 175.0]), np.array([330.0, 175.0])
    FW = 900  # defender mirrored about x = 450, so his local x 330 lands at 570
    def_pose = dict(lean)
    att_pose = dict(lean)
    # targets on the other man, in canvas space
    def_world = solve(def_pose, def_root_local)
    att_world = solve(att_pose, att_root)
    def_neck = world_mirror(point(def_world, 'torso', None) + np.array([10, 30]), FW)
    def_elbow = world_mirror(point(def_world, 'upper', 'elbow'), FW)
    att_neck = point(att_world, 'torso', None) + np.array([10, 30])
    att_elbow = point(att_world, 'upper', 'elbow')
    att_pose = reach(att_pose, att_root, 'upper', 'fore', def_neck, 1)
    att_pose = reach(att_pose, att_root, 'upperB', 'foreB', def_elbow, -1)
    # defender reaches in his own (unmirrored) space
    def_pose = reach(def_pose, def_root_local, 'upper', 'fore', world_mirror(att_neck, FW), 1)
    def_pose = reach(def_pose, def_root_local, 'upperB', 'foreB', world_mirror(att_elbow, FW), -1)
    c2 = np.zeros((H, W, 4), np.float32)
    draw(c2, def_pose, def_root_local, flip_w=FW)
    draw(c2, att_pose, att_root)
    cv2.imwrite(out, np.hstack([magenta(c1), np.full((H, 16, 3), 40, np.uint8), magenta(c2)]))
