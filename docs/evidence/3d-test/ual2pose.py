# Copies Quaternius joint positions (from ual3d.mjs) onto our rig as pose keys.
# Punching arm (their left -> our free arm _r) copies directions; torso, legs and the other arm take only changes.
import sys, json, numpy as np
from scipy.spatial.transform import Rotation as Rot
jf, rigf, out = sys.argv[1:4]
D = json.load(open(jf)); FR = D['frames']
rig = json.load(open(rigf)); RP = {n: np.array(p) for n, p in zip(rig['names'], rig['pos'])}
def P(n, f): return np.array(FR[f][n])
AIM = {'shoulder_r': ('upperarm_l', 'lowerarm_l'), 'elbow_r': ('lowerarm_l', 'hand_l'), 'wrist_r': ('hand_l', 'middle_01_l'),
       'shoulder_l': ('upperarm_r', 'lowerarm_r'), 'elbow_l': ('lowerarm_r', 'hand_r'), 'wrist_l': ('hand_r', 'middle_01_r'),
       'hip_r': ('thigh_l', 'calf_l'), 'knee_r': ('calf_l', 'foot_l'), 'ankle_r': ('foot_l', 'ball_l'),
       'hip_l': ('thigh_r', 'calf_r'), 'knee_l': ('calf_r', 'foot_r'), 'ankle_l': ('foot_r', 'ball_r'), 'spine': ('pelvis', 'spine_03')}
KID = {'shoulder_r': 'elbow_r', 'elbow_r': 'wrist_r', 'wrist_r': 'hand_r', 'shoulder_l': 'elbow_l', 'elbow_l': 'wrist_l', 'wrist_l': 'hand_l',
       'hip_r': 'knee_r', 'knee_r': 'ankle_r', 'ankle_r': 'toe_r', 'hip_l': 'knee_l', 'knee_l': 'ankle_l', 'ankle_l': 'toe_l', 'spine': 'chest'}
ABS = {'shoulder_r', 'elbow_r', 'wrist_r'}
def unit(v): return v / np.linalg.norm(v)
def minrot(a, b):
    a, b = unit(a), unit(b); v = np.cross(a, b)
    if np.linalg.norm(v) < 1e-8: return Rot.identity()
    return Rot.from_rotvec(unit(v) * np.arccos(np.clip(a @ b, -1, 1)))
def frame(up, left):
    u = unit(up); l = left - u * (left @ u); l = unit(l); return np.stack([l, u, np.cross(l, u)], 1)
def W(name, f):
    if name == 'pelvis': return Rot.from_matrix(frame(P('spine_01', f) - P('pelvis', f), P('thigh_l', f) - P('thigh_r', f)))
    return Rot.from_matrix(frame(P('neck_01', f) - P('spine_03', f), P('upperarm_l', f) - P('upperarm_r', f)))
W0 = {n: W(n, 0) for n in ('pelvis', 'chest')}
H_them = P('Head', 0)[1] - min(P('ball_l', 0)[1], P('ball_r', 0)[1]); H_us = RP['neck'][1] - min(RP['toe_l'][1], RP['toe_r'][1])
keys = []
for f in range(len(FR)):
    k = {'frames': 1, 'ease': 'lin', 'aim': {}, 'world': {}}
    for mb, (a, b) in AIM.items():
        d = P(b, f) - P(a, f)
        if mb not in ABS: d = minrot(P(b, 0) - P(a, 0), d).apply(RP[KID[mb]] - RP[mb])
        k['aim'][mb] = [round(float(x), 4) for x in unit(d)]
    for n in ('pelvis', 'chest'): k['world'][n] = [round(float(x), 5) for x in (W(n, f) * W0[n].inv()).as_quat()]
    dp = (P('pelvis', f) - P('pelvis', 0)) * (H_us / H_them); k['root'] = [round(float(x), 4) for x in dp]
    keys.append(k)
keys[0]['frames'] = 0
json.dump({'keys': keys}, open(out, 'w')); print('keys', len(keys))
