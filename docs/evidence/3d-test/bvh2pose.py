# Reads a CMU BVH clip, finds punches, and writes pose keys for anim3d.mjs:
# limb directions (aim) plus full pelvis/chest orientation (world quaternions), in the wrestler's frame.
import sys, json, re, numpy as np
from scipy.spatial.transform import Rotation as Rot
bvh, rigf, out = sys.argv[1:4]
start = int(sys.argv[4]) if len(sys.argv) > 4 else -1
dur = float(sys.argv[5]) if len(sys.argv) > 5 else 1.4
MIRROR = len(sys.argv) > 6 and sys.argv[6] == 'mirror'
fps_out = 12
txt = open(bvh).read().split('MOTION')
tok = txt[0].split()
joints, stack, i = [], [], 0
while i < len(tok):
    t = tok[i]
    if t in ('ROOT', 'JOINT'):
        joints.append({'name': tok[i + 1], 'parent': stack[-1] if stack else -1, 'chan': []}); i += 2
    elif t == 'End':
        joints.append({'name': joints[stack[-1]]['name'] + '_end', 'parent': stack[-1], 'chan': []}); i += 2
    elif t == '{': stack.append(len(joints) - 1); i += 1
    elif t == '}': stack.pop(); i += 1
    elif t == 'OFFSET': joints[-1]['off'] = np.array(list(map(float, tok[i + 1:i + 4]))); i += 4
    elif t == 'CHANNELS':
        n = int(tok[i + 1]); joints[-1]['chan'] = tok[i + 2:i + 2 + n]; i += 2 + n
    else: i += 1
lines = txt[1].strip().split('\n'); ft = float(lines[1].split(':')[1]); data = np.array([list(map(float, l.split())) for l in lines[2:]])
F = len(data); J = len(joints); pos = np.zeros((F, J, 3)); rot = [None] * J; c = 0
for j, jt in enumerate(joints):
    ch = jt['chan']; vals = data[:, c:c + len(ch)]; c += len(ch)
    tr = np.zeros((F, 3)); order = ''; ang = []
    for k, name in enumerate(ch):
        if name.endswith('position'): tr[:, 'XYZ'.index(name[0])] = vals[:, k]
        else: order += name[0]; ang.append(vals[:, k])
    R = Rot.from_euler(order, np.stack(ang, 1), degrees=True) if order else Rot.identity(F)
    if jt['parent'] < 0: rot[j] = R; pos[:, j] = tr + jt['off']
    else:
        p = jt['parent']; pos[:, j] = pos[:, p] + rot[p].apply(np.tile(jt['off'], (F, 1))); rot[j] = rot[p] * R
ix = {jt['name']: j for j, jt in enumerate(joints)}
def swap(n): return n.replace('Left', '#').replace('Right', 'Left').replace('#', 'Right').replace('LThumb', '#').replace('RThumb', 'LThumb').replace('#', 'RThumb').replace('LHip', '#').replace('RHip', 'LHip').replace('#', 'RHip')
def P0(n): return pos[:, ix[n]]
def P(n): return P0(swap(n)) if MIRROR else P0(n)
# body frame from the first frame: x = actor's left, y = up, z = forward
up = np.array([0, 1, 0.]); left0 = (P0('LeftUpLeg') - P0('RightUpLeg'))[0]; left0[1] = 0; left0 /= np.linalg.norm(left0)
fwd0 = np.cross(left0, up)
B = np.stack([left0, up, fwd0])  # rows: mine x,y,z in bvh coords
def tomine(v):
    r = v @ B.T
    if MIRROR: r = r * np.array([-1, 1, 1])
    return r
def unit(v): return v / np.linalg.norm(v, axis=-1, keepdims=True)
# find punches: a hand far forward of the chest
chest = P('Spine1'); reachL = tomine(P('LeftHand') - chest)[:, 2]; reachR = tomine(P('RightHand') - chest)[:, 2]
height = np.ptp(tomine(pos[0])[:, 1])
if start < 0:
    pk = np.argmax(np.maximum(reachL, reachR)); start = max(0, pk - int(0.55 / ft))
    print('peak frame', pk, 'left' if reachL[pk] > reachR[pk] else 'right', 'reach', round(float(max(reachL[pk], reachR[pk]) / height), 2))
rig = json.load(open(rigf)); RP = {n: np.array(p) for n, p in zip(rig['names'], rig['pos'])}
H_mine = RP['neck'][1] - min(RP['toe_l'][1], RP['toe_r'][1])
# my bone -> (bvh from, bvh to). viewer-right arm (_r) is the actor's LEFT, since he faces the camera
AIM = {'shoulder_r': ('LeftArm', 'LeftForeArm'), 'elbow_r': ('LeftForeArm', 'LeftHand'), 'wrist_r': ('LeftHand', 'LeftHandIndex1'),
       'shoulder_l': ('RightArm', 'RightForeArm'), 'elbow_l': ('RightForeArm', 'RightHand'), 'wrist_l': ('RightHand', 'RightHandIndex1'),
       'hip_r': ('LeftUpLeg', 'LeftLeg'), 'knee_r': ('LeftLeg', 'LeftFoot'), 'ankle_r': ('LeftFoot', 'LeftToeBase'),
       'hip_l': ('RightUpLeg', 'RightLeg'), 'knee_l': ('RightLeg', 'RightFoot'), 'ankle_l': ('RightFoot', 'RightToeBase'),
       'spine': ('Hips', 'Spine1')}
def frame_quat(up_t, left_t, up_r, left_r):  # rotation taking rest (up_r, left_r) frame to target frame
    def basis(u, l):
        u = u / np.linalg.norm(u); l = l - u * (l @ u); l /= np.linalg.norm(l); return np.stack([l, u, np.cross(l, u)], 1)
    return Rot.from_matrix(basis(up_t, left_t) @ basis(up_r, left_r).T).as_quat()
step = max(1, round(1 / fps_out / ft)); n = int(dur / ft)
keys = []; hip0 = tomine(P('Hips')[start])
KID = {'hip_r': 'knee_r', 'knee_r': 'ankle_r', 'ankle_r': 'toe_r', 'hip_l': 'knee_l', 'knee_l': 'ankle_l', 'ankle_l': 'toe_l', 'spine': 'chest'}
DELTA = set(KID)  # torso and legs: apply the boxer's change from his first frame to the wrestler's own stance
def minrot(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b
    if np.linalg.norm(v) < 1e-8: return Rot.identity()
    return Rot.from_rotvec(v / np.linalg.norm(v) * np.arccos(np.clip(c, -1, 1)))
def wq(name, f):
    if name == 'pelvis': return Rot.from_quat(frame_quat(tomine(P('Spine')[f] - P('Hips')[f]), tomine(P('LeftUpLeg')[f] - P('RightUpLeg')[f]), RP['spine'] - RP['pelvis'], RP['hip_r'] - RP['hip_l']))
    return Rot.from_quat(frame_quat(tomine(P('Head')[f] - P('Spine1')[f]), tomine(P('LeftArm')[f] - P('RightArm')[f]), RP['neck'] - RP['chest'], RP['shoulder_r'] - RP['shoulder_l']))
W0 = {n: wq(n, start) for n in ('pelvis', 'chest')}
for f in range(start, min(F, start + n + 1), step):
    k = {'frames': 1, 'ease': 'lin', 'aim': {}, 'world': {}}
    for mb, (a, b_) in AIM.items():
        d = tomine(P(b_)[f] - P(a)[f])
        if mb in DELTA: d = minrot(tomine(P(b_)[start] - P(a)[start]), d).apply(RP[KID[mb]] - RP[mb])
        k['aim'][mb] = [round(float(x), 4) for x in unit(d)]
    for nm in ('pelvis', 'chest'): k['world'][nm] = [round(float(x), 5) for x in (wq(nm, f) * W0[nm].inv()).as_quat()]
    d = (tomine(P('Hips')[f]) - hip0) * (H_mine / height); k['root'] = [round(float(d[0]) * 0.5, 4), round(float(d[1]), 4), round(float(d[2]) * 0.6, 4)]
    keys.append(k)
keys[0]['frames'] = 0
json.dump({'keys': keys, 'source': f'{bvh} frames {start}+'}, open(out, 'w'))
print('keys', len(keys), 'start', start, 'step', step)
