"""haymaker: Astra's table (docs/moves/haymaker.md), mirrored so the rear (right) hand nearest the camera throws it.
# Usage: python3 tools/blender/sheets/<move>.py tools/blender/sheets/<move>.params.json tools/blender/moves/<move>.sheet.json [moves/heavy_forearm.sheet.json]
Astra's arm angles (elevation, sweep, elbow) become a wrist path by forward kinematics in A's chest frame."""
import json, math, sys
P = json.load(open(sys.argv[1]))
# frame, torso, hips, chest, knee lead, knee rear, shoulder, sweep, elbow, heel | B torso, chest, head, chin, knee l, knee r, step l, step r
T = [(1,6,0,0,22,18,22,25,115,0,6,0,0,-6,18,22,0,0),(6,5,-4,-8,28,17,30,50,110,0,6,0,0,-6,18,22,0,0),
 (12,1,-12,-24,36,15,48,85,100,0,6,0,0,-6,18,22,0,0),(18,-5,-20,-38,42,14,68,110,88,0,6,0,0,-6,18,22,0,0),
 (22,-7,-23,-44,46,15,78,118,82,0,6,0,0,-6,18,22,0,0),(24,-6,-18,-44,43,18,80,118,82,1,6,0,0,-6,18,22,0,0),
 (28,0,-3,-32,34,23,86,108,78,3,6,0,0,-6,18,22,0,0),(32,7,15,-8,24,29,96,90,70,5,6,0,0,-6,18,22,0,0),
 (34,11,24,10,19,32,100,70,62,6,6,0,0,-6,18,22,0,0),(36,15,32,30,15,35,100,48,52,7,6,0,0,-6,18,22,0,0),
 (38,18,38,47,13,37,98,30,44,8,6,0,0,-6,18,22,0,0),(40,20,42,58,12,39,94,20,42,8,3,5,20,4,15,25,0,0),
 (42,22,45,68,13,41,88,10,46,8,-3,14,32,13,12,30,0,0),(46,24,46,76,16,43,74,-8,58,7,-13,29,36,21,9,36,0,0),
 (50,21,42,70,20,40,60,-12,74,6,-22,40,27,17,10,32,0,6),(54,17,34,56,23,35,48,0,90,4,-27,46,16,10,14,24,0,25),
 (58,13,24,39,25,30,38,15,102,2,-23,42,8,3,18,30,0,43),(62,10,14,23,25,26,32,24,110,0,-14,34,0,-5,22,46,0,43),
 (68,7,5,8,23,21,26,28,115,0,-3,23,-5,-12,30,42,14,43),(74,6,0,0,22,18,22,25,115,0,9,15,-7,-18,38,36,31,43),
 (80,6,0,0,22,18,22,25,115,0,17,10,-4,-20,43,38,31,43),(88,6,0,0,22,18,22,25,115,0,12,8,0,-14,34,32,31,43)]
L1, L2 = P.get('l1', 30), P.get('l2', 27)          # cm, upper arm and forearm to the wrist
SH = P.get('shoulder', [-4, 4, 18])                # right shoulder from the sternum, chest frame: fwd, up, near
def curve(rows, f):
    for a, b in zip(rows, rows[1:]):
        if a[0] <= f <= b[0]:
            t = (f - a[0]) / (b[0] - a[0]); return [x + (y - x) * t for x, y in zip(a[1:], b[1:])]
    return list(rows[-1][1:])
def norm(v): l = math.sqrt(sum(x * x for x in v)); return [x / l for x in v]
def rot(v, chest):  # chest frame (fwd, up, near) -> A's own frame; + chest brings the near (right) side forward
    c, s = math.cos(math.radians(chest)), math.sin(math.radians(chest))
    return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]
def arm(e, sweep, flex):
    e, sw, fl = map(math.radians, (e, sweep, flex))
    du = [math.cos(sw) * math.sin(e), -math.cos(e), math.sin(sw) * math.sin(e)]  # sweep 0 ahead, 90 out to the side
    t = max(0.0, min(1.0, (sweep - 30) / 60))  # wind-up folds the forearm up; delivery folds it in, a hook
    w = [(1 - t) * 0.6 + t * 0.2, t * 1.0 + (1 - t) * 0.1, -(1 - t) * 1.0]
    wd = sum(a * b for a, b in zip(w, du)); n = norm([a - wd * b for a, b in zip(w, du)])
    df = [math.cos(fl) * a + math.sin(fl) * b for a, b in zip(du, n)]
    return [SH[i] + L1 * du[i] + L2 * df[i] for i in range(3)], du
cols = ['sheet frame', 'A torso', 'A hips', 'A chest', 'A pelvis fwd', 'A pelvis drop', 'A lead foot fwd', 'A lead foot up',
        'A rear foot fwd', 'A rear foot up', 'A rear heel up', 'A rear heel out', 'hand fwd', 'hand up', 'hand near',
        'pole fwd', 'pole up', 'pole near', 'B torso', 'B chest', 'B head turn', 'B head', 'B knee lead', 'B knee rear', 'B step']
PEL = P.get('pelvis', [[1, 0], [22, -6], [28, -2], [38, 6], [46, 9], [62, 4], [88, 0]])
rows = []
for f in range(1, 89):
    r = curve(T, f)
    torso, hips, chest, kl, kr, e, sweep, flex, heel = r[:9]
    wr, du = arm(e, sweep, flex)
    wr, du = rot(wr, chest), rot(du, chest)
    wr[2] += curve(P.get('near_bias', [[1, 0], [28, 0], [36, 22], [40, 24], [46, 12], [56, 0], [88, 0]]), f)[0]
    # Ease the fist down at the wind-up peak, then carry the swing through the jaw.
    wr[1] += curve(P.get('windup_up_bias', [[1, 0], [18, 0], [22, -6.7], [24, -6.04], [28, 0], [88, 0]]), f)[0]
    wr[0] += curve(P.get('follow_fwd_bias', [[1, 0], [42, 0], [44, 6.7], [46, 4], [48, 0], [88, 0]]), f)[0]
    out = 0 if f < 24 or f > 61 else P.get('heel_out', 45) * min(1, (f - 24) / 8, (64 - f) / 6)
    drop = P.get("drop", 4) + 0.1 * (max(kl, kr) - 18)
    drop += curve(P.get('drop_fit', [[1, 4], [24, 4], [32, 5], [46, 6], [58, 5], [88, 4]]), f)[0]
    rear_up = curve(P.get('rear_sole', [[1, 1.34], [12, 1.0], [22, .95], [24, .95], [28, 1.26],
        [32, 2.12], [40, 2.18], [54, 2.55], [58, 2.43], [62, 1.58], [88, 1.34]]), f)[0]
    rows.append([f] + [round(v, 2) for v in (torso, hips, chest, curve(PEL, f)[0], drop, 25, .95, -25, rear_up, heel, out,
                 wr[0], wr[1], wr[2])] + [round(v, 3) for v in du] + [round(v, 2) for v in (r[9], r[10], r[11], r[12], r[13], r[14], r[16])])
if P.get('strike_path'):
    for row in rows:
        f=row[0]
        if P['strike_path'][0][0] <= f <= P['strike_path'][-1][0]:
            row[12:18]=[round(v,4) for v in curve(P['strike_path'],f)]
if P.get('defender'):
    for row in rows:
        if row[0]>=P['defender'][0][0]:
            row[22:25]=[round(v,3) for v in curve(P['defender'],row[0])]
sheet = {'move': 'haymaker' , 'family': 'strike', 'sheet': 'docs/moves/haymaker.md', 'rules': 'moves/haymaker.rules.json',
 'actions': {'A': 'Haymaker_A', 'B': 'Haymaker_B'},
 'comment': "Astra's table from docs/moves/haymaker.md, mirrored: A leads with his left foot and throws the rear right hand "
            "(nearest the camera) into B's camera-side jaw, so the swing is seen. Astra's shoulder, sweep and elbow angles are "
            "turned into a wrist path in A's chest frame; the elbow pole is the upper arm. Astra's 'A heel' is the rear heel.",
 'columns': cols, 'table': rows, 'timing': [[1, 0], [2, 0.51], [88, 43.51]], 'phases': {'impact': 38},
 'lead': {'A': 'l', 'B': 'l'}, 'strike_arm': 'r', 'hand_shape': 'fist',
 'target': {'bone': 'Head', 'offset': P.get('target', [7, -7, 7])}, 'stance_split_cm': 45,
 'b_hands': 'tight', 'b_fling': [[1, 0], [28, 0], [36, 0.1], [40, 0.2], [54, 0.55], [62, 0.4], [74, 0], [88, 0]], 'b_rear_air': [48, 57], 'lead_draw_back': P.get('draw', [[1, 0], [47, 0], [50, -6], [54, -25], [58, -43], [63, -43], [74, -12], [88, -12]]),
 **({'b_pelvis_cm': P['b_pelvis_cm']} if 'b_pelvis_cm' in P else {})}
json.dump(sheet, open(sys.argv[2], 'w'), indent=1)
