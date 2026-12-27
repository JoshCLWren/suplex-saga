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
 (18,6,8,-12,32,23,100,141,24, 6,0,0,-6,18,22,0),
 (20,-3,22,32,29,16,108,140,24, 6,0,0,-6,18,22,0),
 (22,-7,32,58,26,12,114,138,24, 6,0,0,-6,18,22,0),
 (24,-4,36,68,26,12,115,138,24, 4,4,22,4,16,24,0),
 (26,2,38,68,28,14,110,136,24, 0,12,36,11,12,28,0),
 (28,4,36,66,30,17,102,134,24, -6,22,40,15,10,32,0),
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
    # Both soles planted through f6; then lead advances 24cm. Rear ball
    # stays planted until f30 and travels exactly 18cm during recovery.
    if f <= 6: lead, lup = 22, 0
    elif f <= 14:
        t = (f - 6) / 8
        lead, lup = 22 + 24 * t, 5 * math.sin(math.pi * t)
    else: lead, lup = 46, 0
    if f <= 30: rear, rup = -22, 0
    elif f <= 38:
        t = (f - 30) / 8
        rear, rup = -22 + 18 * t, 5 * math.sin(math.pi * t)
    else: rear, rup = -4, 0
    heel = 0.0 if f < 15 or f > 30 else 5 * min(1, (f - 15) / 3, (30 - f) / 3 + 0.0001)
    heel_out = 0.0 if f < 15 or f > 30 else P.get('heel_out', 25) * min(1, (f - 15) / 5, (30 - f) / 4 + 0.0001)
    pts = [(1, 0), (6, 2), (14, 14), (22, 24), (26, 22), (28, 18), (30, 18), (38, 22), (60, 22)]
    pelvis = next(a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0]) for a, b in zip(pts, pts[1:]) if a[0] <= f <= b[0])
    # The ball bone's default height is a joint-centre reference, not the
    # lowest skinned boot vertex. Calibrate the two sole offsets on the rig.
    lup += 0.95
    boot = [(1,1.25),(6,1.3),(8,1.47),(10,1.69),(12,2.08),(14,1.63),
            (16,.91),(18,1.17),(20,1.5),(22,1.61),(24,1.61),(26,1.59),
            (28,1.18),(30,2.83),(32,0),(36,0),(38,1.47),(60,1.48)]
    rup += next(aa[1]+(bb[1]-aa[1])*(f-aa[0])/(bb[0]-aa[0])
                for aa,bb in zip(boot,boot[1:]) if aa[0]<=f<=bb[0])
    return pelvis, lead, lup, rear, rup, heel, heel_out
cols = ['sheet frame', 'A torso', 'A hips', 'A chest', 'A lean', 'A pelvis fwd', 'A pelvis drop', 'A lead foot fwd', 'A lead foot up',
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
    # Flare and raise the elbow before contact, not during the strike.
    pu += 0.305 * max(0, 1 - abs(f-14)/4)
    # Dip the folded wrist during the sweep, then return to the impact key.
    w[1] -= 5 * max(0, min(1, (f-16)/2, (22-f)/2))
    if f <= 30: bst = 0
    elif f < 32: bst = 2.5
    # The native rig needs extra knee fold to lift each recovery sole.
    # Keep the other foot planted while the rear moves, then the lead.
    def knee_fit(keys, default):
        for aa,bb in zip(keys,keys[1:]):
            if aa[0]<=f<=bb[0]:
                return aa[1]+(bb[1]-aa[1])*(f-aa[0])/(bb[0]-aa[0])
        return default
    bkr=knee_fit([(30,34),(32,42),(34,48),(36,43),(38,36),(40,30)],bkr)
    bkl=knee_fit([(46,25),(48,42),(50,47),(52,43),(54,34)],bkl)
    pel, lead, lup, rear, rup, heel, hout = feet(f)
    drop = 3 + 0.12 * (max(kl, kr) - 18) + (P.get('pivot_drop', 4) * min(1, max(0, (f - 12) / 4), max(0, (32 - f) / 4)))
    lean = -P.get('lift_lean', 14) * max(0,min(1,(f-6)/8,(32-f)/8))
    table.append([f] + [round(v, 2) for v in (at, ah, ac, lean)] + [ round(pel, 2), round(drop, 2), round(lead, 2), round(lup, 2), round(rear, 2), round(rup, 2),
                  round(heel, 2), round(hout, 2), round(hf, 2), round(w[1], 2), round(hn, 2), round(pf, 3), round(pu, 3),
                  round(pn, 3)] + [round(v, 2) for v in (bt, bc, bh, bchin, bkl, bkr, bst)])
# Fit the wrists and poles at the rendered even-frame keys, then interpolate
# between them. The source params preserve reproducible anatomical corrections.
if P.get('fit_keys'):
    indices=[cols.index(k) for k in ('hand fwd','hand up','hand near','pole fwd','pole up','pole near')]
    endpoints={r[0]:r for r in table}
    fits=[[6,*[endpoints[6][i] for i in indices]],*P['fit_keys'],
          [38,*[endpoints[38][i] for i in indices]]]
    for row in table:
        f=row[0]
        for start,end in zip(fits,fits[1:]):
            if start[0] <= f <= end[0]:
                u=(f-start[0])/(end[0]-start[0])
                for i,v in zip(indices,lerp(start[1:],end[1:],u)):
                    row[i]=round(v,4)
                break
# extra rows at every frame where the feet or tuck change shape, so the interpolation follows them
sheet = {
 'move': 'elbow_smash', 'family': 'strike', 'sheet': 'docs/moves/elbow_smash.md', 'rules': 'moves/elbow_smash.rules.json',
 'actions': {'A': 'ElbowSmash_A', 'B': 'ElbowSmash_B'},
 'comment': "Astra's table from docs/moves/elbow_smash.md, made into a hand path by tools: the wrist stays folded at A's own chest "
            "(it turns with his chest) and the elbow pole follows Astra's upper-arm elevation; feet from Astra's contacts table.",
 'columns': cols, 'table': table, 'timing': [[1, 0], [2, 0.51], [60, 29.51]], 'phases': {'impact': 22},
 'lead': {'A': 'l', 'B': 'l'}, 'strike_arm': 'r', 'hand_shape': 'elbow',
 'target': {'bone': 'Head', 'offset': P.get('target', [8, -7, 6])},
 'stance_split_cm': 45, **({'b_pelvis_cm': P['b_pelvis_cm']} if 'b_pelvis_cm' in P else {}), 'b_hands': 'low', 'b_fling': [[1, 0.35], [8, 0.4], [12, 0.45], [32, 0.45], [34, 0.3], [36, 0.1], [38, 0], [60, 0]], 'b_rear_air': [31, 39], 'lead_draw_back': [[1, 0], [30, 0], [32, -5], [36, -22], [40, -38], [46, -38], [53, -16], [60, -16]],
}
json.dump(sheet, open(sys.argv[2] if len(sys.argv) > 2 else 'elbow_smash.sheet.json', 'w'), indent=1)
