"""Assemble a pose from the December 24 puppet parts. Each part rotates about its joint and hangs from its parent."""
import sys, json, math
import numpy as np
import cv2

P = '/tmp/claude-1000/s/121563066779/scratchpad/parts/'


def load(name):
    return cv2.imread(P + name + '.png', cv2.IMREAD_UNCHANGED)


# part: image, joint (where it hangs, in its own pixels), sockets (named points children hang from)
PARTS = {
    'torso': ('bent3', (118, 10), {'shL': (34, 44), 'shR': (202, 44), 'waist': (118, 172)}),
    'hips': ('hips0', (73, 14), {'hipL': (44, 50), 'hipR': (102, 50)}),
    'upper': ('arms0', (26, 22), {'elbow': (26, 116)}),
    'upperB': ('arms0', (26, 22), {'elbow': (26, 116)}),
    'fore': ('arms4', (25, 16), {'wrist': (25, 114)}),
    'foreB': ('arms4', (25, 16), {'wrist': (25, 114)}),
    'hand': ('hands7', (20, 6), {}),
    'handB': ('hands7', (20, 6), {}),
    'thigh': ('legs0', (32, 30), {'knee': (32, 140)}),
    'thighB': ('legs0', (32, 30), {'knee': (32, 140)}),
    'shin': ('legs4', (30, 26), {'ankle': (30, 128)}),
    'shinB': ('legs4', (30, 26), {'ankle': (30, 128)}),
    'foot': ('feet1', (27, 44), {}),
    'footB': ('feet1', (27, 44), {}),
}

# bone: (part, parent, socket, angle relative to parent). Draw order is the list order.
def rig(pose):
    a = lambda k, d=0: pose.get(k, d)
    return [
        ('torso', None, None, a('torso', 0)),
        ('thighB', 'hips', 'hipL', a('thighB', 6)),
        ('thigh', 'hips', 'hipR', a('thigh', -6)),
        ('hips', 'torso', 'waist', a('hips', 0)),
        ('footB', 'shinB', 'ankle', a('footB', 0)),
        ('shinB', 'thighB', 'knee', a('shinB', -4)),
        ('foot', 'shin', 'ankle', a('foot', 0)),
        ('shin', 'thigh', 'knee', a('shin', 4)),
        ('upperB', 'torso', 'shL', a('upperB', 8)),
        ('foreB', 'upperB', 'elbow', a('foreB', -6)),
        ('handB', 'foreB', 'wrist', a('handB', 0)),
        ('upper', 'torso', 'shR', a('upper', -8)),
        ('hand', 'fore', 'wrist', a('hand', 0)),
        ('fore', 'upper', 'elbow', a('fore', 6)),
    ]


def render(pose, size=(700, 900), root=(350, 250)):
    bones = rig(pose)
    world = {}  # part -> 2x3 matrix from part pixels to canvas
    order = {b[0]: b for b in bones}

    def mat(name):
        if name in world:
            return world[name]
        part, parent, socket, ang = order[name]
        jx, jy = PARTS[part][1]
        if parent is None:
            px, py = root
            base = 0.0
        else:
            pm = mat(parent)
            sx, sy = PARTS[parent][2][socket]
            px, py = pm @ np.array([sx, sy, 1.0])
            base = math.degrees(math.atan2(pm[1, 0], pm[0, 0]))
        t = math.radians(base + ang)
        c, s = math.cos(t), math.sin(t)
        R = np.array([[c, -s], [s, c]])
        off = np.array([px, py]) - R @ np.array([jx, jy])
        world[name] = np.hstack([R, off[:, None]])
        return world[name]

    canvas = np.zeros((size[1], size[0], 4), np.float32)
    for name, *_ in bones:
        img = load(PARTS[name][0]).astype(np.float32)
        m = mat(name)
        w = cv2.warpAffine(img, m, size, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
        al = w[..., 3:4] / 255.0
        canvas[..., :3] = canvas[..., :3] * (1 - al) + w[..., :3] * al
        canvas[..., 3:4] = np.maximum(canvas[..., 3:4], w[..., 3:4])
    return canvas


def on_magenta(c):
    bg = np.zeros_like(c[..., :3]); bg[:] = (255, 0, 255)
    al = c[..., 3:4] / 255.0
    return (bg * (1 - al) + c[..., :3] * al).astype(np.uint8)


if __name__ == '__main__':
    poses = json.loads(sys.argv[1])
    out = sys.argv[2]
    imgs = [on_magenta(render(p)) for p in poses]
    cv2.imwrite(out, np.hstack(imgs))
