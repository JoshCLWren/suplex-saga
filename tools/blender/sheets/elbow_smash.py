"""Turn Astra's elbow_smash table (docs/moves/elbow_smash.md) into a strike sheet with feet, hand path and pole."""
# Usage: python3 tools/blender/sheets/<move>.py tools/blender/sheets/<move>.params.json tools/blender/moves/<move>.sheet.json [moves/heavy_forearm.sheet.json]
import json, math, sys
# frame, A torso, hips, chest, knees(l/r), arm, elbow, step | B torso, chest, head, chin, knees(l/r), step
T = [
 (1, 6,-12,-18,18,22,22,115,0, 6,0,0,-6,18,22,0),
 (6, 8,-18,-28,20,28,36,124,0, 6,0,0,-6,18,22,0),
 (10,10,-24,-40,26,34,62,136,8, 6,0,0,-6,18,22,0),
 (14,12,-22,-46,32,36,84,142,24, 6,0,0,-6,18,22,0),
 (16,12,-8,-36,34,30,92,142,24, 6,0,0,-6,18,22,0),
 (18,11,8,-12,32,23,100,141,24, 6,0,0,-6,18,22,0),
 (20,10,22,20,29,16,108,140,24, 6,0,0,-6,18,22,0),
 (22,9,32,48,26,12,114,138,24, 6,0,0,-6,18,22,0),
 (24,9,36,60,26,12,115,138,24, 4,4,22,4,16,24,0),
 (26,10,38,68,28,14,110,136,24, 0,12,36,11,12,28,0),
 (28,11,36,66,30,17,102,134,24, -6,22,40,15,10,32,0),
 (32,10,26,46,29,20,82,130,24, -13,32,30,12,9,36,5),
 (36,8,12,22,25,22,58,124,24, -19,36,18,7,14,28,22),
 (40,7,-2,2,22,22,36,118,24, -21,30,8,2,18,30,38),
 (44,6,-10,-14,20,22,24,115,24, -14,20,2,-6,22,42,38),
 (48,6,-12,-18,18,22,22,115,24, -5,12,-4,-12,28,38,38),
 (54,6,-12,-18,18,22,22,115,24, 7,6,-6,-16,34,32,38),
 (60,6,-12,-18,18,22,22,115,24, 12,4,-4,-12,30,28,38),
]
P = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else {}
TUCK = P.get('tuck', [12, 2, -6])     # wrist in A's chest frame while the elbow smashes: fwd, up, near (cm)
GUARD = P.get('guard', [22, 0, 12])   # wrist in guard
H_WIND, H_HIT = P.get('h_wind', 80), P.get('h_hit', 45)  # upper arm's horizontal angle from fwd toward near, chest frame
def lerp(a, b, t): return [x + (y - x) * t for x, y in zip(a, b)]
def tuck_amount(f):  # 0 guard .. 1 folded tight: folds 6-10, holds to 28, back to guard by 44
    if f <= 6: return 0.0
    if f <= 10: return (f - 6) / 4
    if f <= 28: return 1.0
    if f <= 44: return 1 - (f - 28) / 16
    return 0.0
def rot(fwd, near, chest):  # chest frame -> A's own frame (+chest brings the right/near side forward)
    c, s = math.cos(math.radians(chest)), math.sin(math.radians(chest))
    return fwd * c + near * s, -fwd * s + near * c
def feet(f):
    # A closes in: the rear (r) ball shuffles up 16 cm on 2-6, the lead (l) ball steps 30 cm on 7-13; the rear heel
    # pivots on its ball 15-30; the rear foot steps up 18 cm on 31-38 (Astra's contacts, plus the shuffle to close)
    if f <= 7: lead, lup = 22, 0
    elif f <= 13: t = (f - 7) / 6; lead, lup = 22 + 30 * t, 5 * math.sin(math.pi * t)
    else: lead, lup = 52, 0
    if f <= 2: rear, rup = -22, 0
    elif f <= 6: t = (f - 2) / 4; rear, rup = -22 + 20 * t, 4 * math.sin(math.pi * t)
    elif f <= 30: rear, rup = -2, 0
    elif f <= 38: t = (f - 30) / 8; rear, rup = -2 + 18 * t, 5 * math.sin(math.pi * t)
    else: rear, rup = 16, 0
    heel = 0.0 if f < 15 or f > 30 else 5 * min(1, (f - 15) / 3, (30 - f) / 3 + 0.0001)
    heel_out = 0.0 if f < 15 or f > 30 else P.get('heel_out', 25) * min(1, (f - 15) / 5, (30 - f) / 4 + 0.0001)
    pts = [(1, 0), (6, 10), (14, 26), (22, 32), (30, 32), (38, 36), (60, 36)]
    pelvis = next(a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0]) for a, b in zip(pts, pts[1:]) if a[0] <= f <= b[0])
    return pelvis, lead, lup, rear, rup, heel, heel_out
cols = ['sheet frame', 'A torso', 'A hips', 'A chest', 'A pelvis fwd', 'A pelvis drop', 'A lead foot fwd', 'A lead foot up',
        'A rear foot fwd', 'A rear foot up', 'A rear heel up', 'A rear heel out', 'hand fwd', 'hand up', 'hand near',
        'pole fwd', 'pole up', 'pole near', 'B torso', 'B chest', 'B head turn', 'B head', 'B knee lead', 'B knee rear', 'B step']
ROWS = sorted(set([r[0] for r in T]) | set(range(1, 61)))
def trow(f):
    for a, b in zip(T, T[1:]):
        if a[0] <= f <= b[0]:
            t = (f - a[0]) / (b[0] - a[0]); return tuple([f] + [x + (y - x) * t for x, y in zip(a[1:], b[1:])])
    return T[-1]
table = []
for (f, at, ah, ac, kl, kr, arm, elb, _st, bt, bc, bh, bchin, bkl, bkr, bst) in map(trow, ROWS):
    w = lerp(GUARD, TUCK, tuck_amount(f))
    hf, hn = rot(w[0], w[2], ac)
    e = math.radians(arm)
    h = math.radians(H_WIND + (H_HIT - H_WIND) * max(0, min(1, (f - 14) / 8)))
    pf, pn = rot(math.sin(e) * math.cos(h), math.sin(e) * math.sin(h), ac)
    pu = -math.cos(e)
    pel, lead, lup, rear, rup, heel, hout = feet(f)
    drop = 3 + 0.12 * (max(kl, kr) - 18) + (P.get('pivot_drop', 4) * min(1, max(0, (f - 12) / 4), max(0, (32 - f) / 4)))
    table.append([f] + [round(v, 2) for v in (at, ah, ac)] + [ round(pel, 2), round(drop, 2), round(lead, 2), round(lup, 2), round(rear, 2), round(rup, 2),
                  round(heel, 2), round(hout, 2), round(hf, 2), round(w[1], 2), round(hn, 2), round(pf, 3), round(pu, 3),
                  round(pn, 3)] + [round(v, 2) for v in (bt, bc, bh, bchin, bkl, bkr, bst)])
# extra rows at every frame where the feet or tuck change shape, so the interpolation follows them
sheet = {
 'move': 'elbow_smash', 'family': 'strike', 'sheet': 'docs/moves/elbow_smash.md', 'rules': 'moves/elbow_smash.rules.json',
 'actions': {'A': 'ElbowSmash_A', 'B': 'ElbowSmash_B'},
 'comment': "Astra's table from docs/moves/elbow_smash.md, made into a hand path by tools: the wrist stays folded at A's own chest "
            "(it turns with his chest) and the elbow pole follows Astra's upper-arm elevation; feet from Astra's contacts table.",
 'columns': cols, 'table': table, 'timing': [[1, 0], [60, 29.5]], 'phases': {'impact': 22},
 'lead': {'A': 'l', 'B': 'l'}, 'strike_arm': 'r', 'hand_shape': 'elbow',
 'target': {'bone': 'Head', 'offset': P.get('target', [8, -7, 6])},
 'stance_split_cm': 45, **({'b_pelvis_cm': P['b_pelvis_cm']} if 'b_pelvis_cm' in P else {}), 'b_hands': 'tight', 'b_fling': [[1, 0], [22, 0], [28, 0.5], [36, 1], [48, 0.6], [60, 0.3]], 'b_rear_air': [31, 39], 'lead_draw_back': [[1, 0], [46, 0], [53, 22], [60, 22]],
}
json.dump(sheet, open(sys.argv[2] if len(sys.argv) > 2 else 'elbow_smash.sheet.json', 'w'), indent=1)
