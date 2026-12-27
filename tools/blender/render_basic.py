"""Render one of the #271 basic clips from a *copy* of wrestlers.blend.

blender -b /tmp/solo.blend -P tools/blender/render_basic.py -- --pose fall_backward --out /tmp/fall
The mapping offsets are in metres, applied after the native action frame.
offsetZByFrame is indexed from startFrame and adds to optional offsetZ.
The existing sprites.py outline and palette can convert raw frames to previews.
"""
import argparse
import json
from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import posing
from render_move import set_action

args = argparse.ArgumentParser()
args.add_argument('--pose', required=True)
args.add_argument('--out', type=Path, required=True)
args.add_argument('--measure-only', action='store_true')
opts = args.parse_args(sys.argv[sys.argv.index('--') + 1:])
clip = json.loads((HERE / 'basics.json').read_text())['poses'][opts.pose]

a = posing.wrestler('A')
a.animation_data.action = None
posing.clear_constraints(a)
posing.reset(a)
posing.place(a, 0, 0, 0)
bpy.data.objects['Body_B'].hide_render = True
set_action(a, clip['action'])
scene = bpy.context.scene
body = bpy.data.objects['Body_A']
offsets = clip.get('offsetZByFrame')
count = clip['endFrame'] - clip['startFrame'] + 1
if offsets is not None and len(offsets) != count:
    raise ValueError('offsetZByFrame must cover the inclusive clip range')
lo, hi = a.animation_data.action.frame_range
if not lo <= clip['startFrame'] <= clip['endFrame'] <= hi:
    raise ValueError('basic clip range outside the native action')
opts.out.mkdir(parents=True, exist_ok=True)
raw = opts.out / 'raw'
if not opts.measure_only:
    raw.mkdir(exist_ok=True)

lowest = []
for i, frame in enumerate(range(clip['startFrame'], clip['endFrame'] + 1)):
    scene.frame_set(frame)
    a.location.z = clip.get('offsetZ', 0.0) + (offsets[i] if offsets else 0.0)
    bpy.context.view_layer.update()
    evaluated = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = evaluated.to_mesh()
    try:
        lowest.append(min((evaluated.matrix_world @ v.co).z for v in mesh.vertices))
    finally:
        evaluated.to_mesh_clear()
    if not opts.measure_only:
        scene.render.filepath = str(raw / f'f{i:03d}.png')
        bpy.ops.render.render(write_still=True)

(opts.out / 'ground.json').write_text(json.dumps({'pose': opts.pose, 'lowest': lowest}))
print(f'{opts.pose}: {count} frames; mesh lowest {min(lowest):.6f} m; highest {max(lowest):.6f} m')
