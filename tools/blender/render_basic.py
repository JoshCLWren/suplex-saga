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

def weighted_vertices(*names):
    groups = {body.vertex_groups[name].index for name in names}
    return [v.index for v in body.data.vertices
            if max(v.groups, key=lambda g: g.weight).group in groups]


def lowest_z(ob, mesh, indices):
    return min((ob.matrix_world @ mesh.vertices[i].co).z for i in indices)


def plant_front_boot():
    """Lower the kneel's front ankle with two-bone IK, preserving the native foot angle."""
    pose = a.pose.bones
    foot = pose['foot_l']
    ankle = a.matrix_world @ foot.matrix
    # Measure the posed sole, not an ankle or toe joint above the shoe.
    ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
    z = lowest_z(ev, ev.data, front_sole)
    if z < 0.001:  # already planted within a millimetre
        return None
    target = bpy.data.objects.new('basic_kneel_front_ankle', None)
    scene.collection.objects.link(target)
    target.matrix_world = ankle
    target.location.z -= z
    ik = pose['calf_l'].constraints.new('IK')
    ik.target = target
    ik.chain_count = 2
    ik.use_stretch = False
    keep_angle = foot.constraints.new('COPY_ROTATION')
    keep_angle.target = target
    bpy.context.view_layer.update()
    return target, ik, keep_angle


if opts.pose == 'kneel':
    front_sole = weighted_vertices('foot_l', 'ball_l')
    rear_shin = weighted_vertices('calf_r')

lowest = []
for i, frame in enumerate(range(clip['startFrame'], clip['endFrame'] + 1)):
    scene.frame_set(frame)
    a.location.z = clip.get('offsetZ', 0.0) + (offsets[i] if offsets else 0.0)
    bpy.context.view_layer.update()
    # Lower only the front leg; the root offset keeps the rear shin at mat level.
    plant = plant_front_boot() if opts.pose == 'kneel' else None
    evaluated = body.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = evaluated.to_mesh()
    try:
        if opts.pose == 'kneel' and frame >= 18:
            for name, indices in [('front sole', front_sole), ('rear shin', rear_shin)]:
                clearance = lowest_z(evaluated, mesh, indices)
                if abs(clearance) > 0.001:
                    raise ValueError(f'kneel frame {frame}: {name} is {clearance:.4f} m off mat')
        lowest.append(min((evaluated.matrix_world @ v.co).z for v in mesh.vertices))
    finally:
        evaluated.to_mesh_clear()
    if not opts.measure_only:
        scene.render.filepath = str(raw / f'f{i:03d}.png')
        bpy.ops.render.render(write_still=True)
    if plant:
        target, ik, keep_angle = plant
        a.pose.bones['foot_l'].constraints.remove(keep_angle)
        a.pose.bones['calf_l'].constraints.remove(ik)
        bpy.data.objects.remove(target, do_unlink=True)

(opts.out / 'ground.json').write_text(json.dumps({'pose': opts.pose, 'lowest': lowest}))
print(f'{opts.pose}: {count} frames; mesh lowest {min(lowest):.6f} m; highest {max(lowest):.6f} m')
