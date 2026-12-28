"""The pose family: builds a move from a posed sheet exported by the Move editor.

blender -b <copy of wrestlers.blend> -P tools/blender/families/pose.py -- moves/<move>.sheet.json

A pose sheet has no angle table: every key carries both men's ring placement and the world position and
orientation of every bone that moved from the rest pose (the editor writes it). Each key becomes one `pose`
step per man, so the built move replays exactly as posed.
"""

import json
import os
import sys

FAMILIES = os.path.dirname(os.path.abspath(__file__))
HERE = os.path.dirname(FAMILIES)
sys.path.insert(0, HERE)
sys.path.insert(0, FAMILIES)
import bpy  # noqa: E402
import common  # noqa: E402
import posing  # noqa: E402

SHEET = json.load(open(os.path.join(HERE, sys.argv[sys.argv.index('--') + 1])))

men = {n: posing.wrestler(n) for n in 'AB'}
for n, ob in men.items():
    posing.clear_constraints(ob)
    posing.new_action(ob, SHEET['actions'][n])

keys = []
for entry in SHEET.get('keys', []):
    frame = entry['frame']
    ops = {}
    for n in 'AB':
        ob = men[n]
        posing.reset(ob)
        part = entry[n]
        ops[n] = common.record(posing.pose, ob, part['root'], part['rot'], part.get('bones', {}))
    for n, ob in men.items():
        posing.key(ob, frame)
    keys.append({'sheet': frame, 'frame': frame, 'A': ops['A'], 'B': ops['B']})

print('POSE', SHEET['move'], len(keys), 'keys')
common.write_spec(HERE, SHEET, 'pose', {'stance': {'A': 0, 'B': 0}}, keys)
bpy.ops.wm.save_mainfile()
