"""european_uppercut: Astra's table (docs/moves/european_uppercut.md) as a strike sheet with feet, hand path and B's recovery."""
# Usage: python3 tools/blender/sheets/<move>.py tools/blender/sheets/<move>.params.json tools/blender/moves/<move>.sheet.json
import json, math, sys
P = json.load(open(sys.argv[1]))
def curve(pts, f):
    for a, b in zip(pts, pts[1:]):
        if a[0] <= f <= b[0]:
            t = (f - a[0]) / (b[0] - a[0]); return [x + (y - x) * t for x, y in zip(a[1:], b[1:])]
    return list(pts[-1][1:]) if f > pts[-1][0] else list(pts[0][1:])
# frame, A torso, hips, shoulders, lean | B torso, B chin, B knee lead, B knee rear   (Astra's table)
T = [(1,6,-15,-20,0,4,-5,12,12),(8,8,-8,-12,0,4,-5,12,12),(15,6,-15,-20,0,5,-5,15,12),(20,5,-20,-25,3,5,-5,15,12),
 (24,9,-23,-30,7,5,-5,15,12),(28,15,-26,-36,12,5,-5,15,12),(32,20,-28,-40,16,5,-5,15,12),(34,22,-30,-42,18,5,-5,15,12),
 (36,21,-23,-40,17,5,-5,15,12),(38,17,-12,-32,13,5,-5,15,12),(40,12,0,-15,7,5,-5,15,12),(42,7,12,5,0,5,-5,15,12),
 (43,5,18,22,-1,5,-5,15,12),(44,2,23,36,-3,5,-5,15,12),(46,-3,27,42,-6,1,16,12,12),(48,-6,29,43,-14,-7,30,8,15),
 (50,-8,30,48,-15,-15,35,7,20),(54,-5,26,42,-11,-25,27,8,28),(58,0,18,30,-6,-29,15,12,25),(62,4,7,14,-2,-22,5,18,40),
 (66,6,-5,0,0,-10,-5,26,38),(72,6,-15,-18,0,4,-12,32,32),(80,6,-15,-20,0,15,-15,35,28),(90,6,-15,-20,0,10,-8,26,22)]
# wrist, cm from A's sternum in his own frame (fwd, up, near): Astra's "A hand" column made into numbers
HAND = P.get('hand', [[1,14,-16,14],[20,14,-14,12],[24,20,-24,14],[28,12,-34,16],[34,6,-42,18],[36,8,-38,18],[38,12,-28,16],
 [40,16,-12,12],[42,20,6,6],[43,23,16,2],[44,27,27,-4],[46,25,36,-10],[48,21,32,-16],[50,16,31,-16],[54,12,30,-10],
 [58,18,6,0],[62,20,-8,8],[66,16,-16,14],[72,14,-16,14],[90,14,-16,14]])
PELVIS = P.get("pelvis", [[1,0],[20,0],[28,-2],[34,-3],[38,2],[42,8],[44,11],[50,13],[58,10],[66,5],[72,2],[90,2]])  # cm added to heavy_forearm's walk-in
DROP = [[1,3],[20,4.5],[24,7],[28,11],[34,P.get('dip',17)],[36,15],[38,11],[40,7],[42,4],[44,3],[50,3],[62,3.5],[72,3],[90,3]]
HEEL = [[1,0,0],[36,0,0],[40,P.get('heel',6),P.get('heel_out',20)],[58,6,20],[64,2,8],[68,0,0],[90,0,0]]
BSTEP = [[1,0],[53,0],[58,22],[62,40],[90,40]]
CHIN = [[1,0],[69,0],[72,0.25],[74,0.5],[80,1],[90,1]]
cols = ['sheet frame', 'A torso', 'A hips', 'A chest', 'A lean', 'A pelvis fwd', 'A pelvis drop', 'A lead foot fwd', 'A lead foot up',
        'A rear foot fwd', 'A rear foot up', 'A rear heel up', 'A rear heel out', 'hand fwd', 'hand up', 'hand near',
        'B torso', 'B head', 'B head turn', 'B knee lead', 'B knee rear', 'B step', 'B chin hand']
rows = []
# One walk-in row per displayed frame. Adjacent 60-fps keys otherwise collide
# under the shared builder's 30-fps mapping and make the two steps stutter.
for f in [*range(1, 42, 2), 44, *range(46, 91, 2)]:
    a = curve(T, f); w = curve(HAND, f)
    # The two eight-frame walk-in beats share the same grounded arrivals as
    # heavy_forearm. Ease on the 30-fps timeline to avoid alternating long
    # and short strides when the 60-fps table is sampled.
    u = min(1, max(0, (f - 1) / 8))
    v = min(1, max(0, (f - 9) / 8))
    ease = lambda t: t * t * (3 - 2 * t)
    rear = -10 + 57 * ease(u)
    lead = 34 + 57 * ease(v)
    heel = curve(HEEL, f)
    rows.append([f] + [round(v, 2) for v in (a[0], a[1], a[2], a[3], (12 + 57 * ease(min(1, (f - 1) / 16)) if f < 17 else 69) + curve(PELVIS, f)[0] - 60, curve(DROP, f)[0], lead - 60,
                 4 * math.sin(math.pi * v), rear - 60, 4 * math.sin(math.pi * u), heel[0], heel[1],
                 w[0], w[1], w[2], a[4], a[5], 0, a[6], a[7], curve(BSTEP, f)[0], curve(CHIN, f)[0])])
sheet = {'move': 'european_uppercut', 'family': 'strike', 'sheet': 'docs/moves/european_uppercut.md',
 'rules': 'moves/european_uppercut.rules.json', 'actions': {'A': 'EuropeanUppercut_A', 'B': 'EuropeanUppercut_B'},
 'comment': "Astra's table from docs/moves/european_uppercut.md: A walks in on heavy_forearm's frames 1-15, dips with a "
            "lateral lean, and drives the inner forearm up under B's jaw; hand path from Astra's 'A hand' column; B's palm cups his chin at the end.",
 'columns': cols, 'table': rows, 'timing': [[1, 0], [41, 20], [44, 21], [46, 22], [90, 44]], 'phases': {'impact': 44},
 'lead': {'A': 'l', 'B': 'l'}, 'strike_arm': 'r', 'hand_shape': 'forearm', 'elbow_pole': P.get('pole', [0.3, -1, 0.5]),
 'target': {'bone': 'Head', 'offset': P.get('target', [7, -8, 2])}, 'stance_split_cm': 45,
 'b_hands': 'tight', 'b_fling': [[1, 0], [45, 0], [48, 0.2], [54, 0.25], [66, 0.15], [90, 0.03]], 'b_rear_air': [54, 61],
 'lead_draw_back': [[1, 0], [65, 0], [71, 25], [90, 25]],
 **({'b_pelvis_cm': P['b_pelvis_cm']} if 'b_pelvis_cm' in P else {})}
# Calibrated per-frame foot targets, obtained with the same shared builder.
if 'defender' in P:
    table = {int(f): vals for f, *vals in P['defender']}
    for row in rows:
        f = row[0]
        if f in table:
            for name, value in zip(('B knee lead', 'B knee rear', 'B step'), table[f]):
                row[cols.index(name)] = value
    sheet['lead_draw_back'] = P['draw']
if 'strike_path' in P:
    table = {int(f): vals for f, *vals in P['strike_path']}
    cols.extend(['pole fwd', 'pole up', 'pole near'])
    for row in rows:
        f = row[0]
        values = table.get(f)
        if values:
            for name, value in zip(('hand fwd', 'hand up', 'hand near'), values[:3]):
                row[cols.index(name)] = value
            row.extend(values[3:])
        else:
            row.extend(sheet['elbow_pole'])
# The shared 30 fps builder also generates odd sheet frames. Use a single
# explicit displayed sample for each key, including the two contact beats:
# sheet 44 and 46 map to displayed 43 and 45 (GIF frames 21 and 22).
for row in rows:
    if row[0] in (44, 46):
        row[0] -= 1
sheet['timing'] = [[1, 0], [89, 44], [90, 44]]
sheet['phases']['impact'] = 43
json.dump(sheet, open(sys.argv[2], 'w'), indent=1)
