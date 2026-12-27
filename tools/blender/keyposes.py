"""Key poses of a move for painting (#273): each man rendered alone, plus his body points from the bones.

    blender -b <copy of wrestlers.blend> --python-exit-code 1 -P tools/blender/keyposes.py -- \
        --move moves/snap_suplex.json --keys 0,11,16,19,21,24,26,34 --out DIR

Frames are counted as render.sh counts them (output frame k = scene frame start + k * step). Writes
DIR/A_kNNN.png and DIR/B_kNNN.png (the other man hidden, transparent background, `--scale` times the sprite size)
and DIR/keys.json: per key its time in ms, and per man the screen points (pixels in those images) of his neck,
head, pelvis, knees, ankles and hands, and his pelvis in metres (x along the ring, z up).
"""

import argparse
import json
import os
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import movespec  # noqa: E402

POINTS = {'neck': 'neck_01', 'head': 'Head', 'pelvis': 'pelvis', 'knee_l': 'calf_l', 'knee_r': 'calf_r',
          'ankle_l': 'foot_l', 'ankle_r': 'foot_r', 'hand_l': 'hand_l', 'hand_r': 'hand_r'}
MEN = {'A': ('Wrestler_A', 'Body_A'), 'B': ('Wrestler_B', 'Body_B')}


def screen(sc, cam, co):
    v = world_to_camera_view(sc, cam, co)
    r = sc.render
    w, h = r.resolution_x * r.resolution_percentage / 100, r.resolution_y * r.resolution_percentage / 100
    return [round(v.x * w, 1), round((1 - v.y) * h, 1)]


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--move', required=True)
    p.add_argument('--keys', required=True, help='output frame numbers, comma separated')
    p.add_argument('--step', type=int, default=1)
    p.add_argument('--scale', type=int, default=3)
    p.add_argument('--out', required=True)
    o = p.parse_args(argv)
    os.makedirs(o.out, exist_ok=True)
    spec = movespec.load(o.move)
    movespec.build(spec)
    sc = bpy.context.scene
    cam = sc.camera
    sc.render.resolution_percentage = 100 * o.scale
    sc.render.film_transparent = True
    arm = {k: bpy.data.objects[a] for k, (a, _) in MEN.items()}
    body = {k: bpy.data.objects[b] for k, (_, b) in MEN.items()}
    act = arm['A'].animation_data.action
    f0 = int(act.frame_range[0])
    out = {'move': spec['move'], 'fps': sc.render.fps, 'step': o.step, 'scale': o.scale,
           'size': [sc.render.resolution_x * o.scale, sc.render.resolution_y * o.scale], 'keys': []}
    for k in [int(x) for x in o.keys.split(',')]:
        f = f0 + k * o.step
        sc.frame_set(f)
        key = {'frame': k, 'ms': round((f - f0) * 1000 / sc.render.fps), 'men': {}}
        for who in MEN:
            pts = {n: screen(sc, cam, arm[who].matrix_world @ arm[who].pose.bones[b].head) for n, b in POINTS.items()}
            pel = arm[who].matrix_world @ arm[who].pose.bones['pelvis'].head
            key['men'][who] = {'points': pts, 'pelvis_m': [round(pel.x, 4), round(pel.z, 4)]}
            other = 'B' if who == 'A' else 'A'
            body[other].hide_render = True
            sc.render.filepath = os.path.join(o.out, f'{who}_k{k:03d}.png')
            bpy.ops.render.render(write_still=True)
            body[other].hide_render = False
        out['keys'].append(key)
    with open(os.path.join(o.out, 'keys.json'), 'w') as fh:
        json.dump(out, fh, indent=1)
    print('KEYPOSES', len(out['keys']), 'keys to', o.out)


main()
