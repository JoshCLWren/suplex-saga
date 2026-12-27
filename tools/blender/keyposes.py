"""Key poses of a move for painting (#273): each man rendered alone, plus his body points from the bones.

    blender -b <copy of wrestlers.blend> --python-exit-code 1 -P tools/blender/keyposes.py -- \
        --move moves/snap_suplex.json --keys 0,11,16,19,21,24,26,34 --out DIR

Frames are counted as render.sh counts them (output frame k = scene frame start + k * step). Writes
DIR/A_kNNN.png and DIR/B_kNNN.png (the other man hidden, transparent background, `--scale` times the sprite size)
and DIR/keys.json: per key its time in ms, and per man the screen points (pixels in those images) of his neck,
head, pelvis, knees, ankles and hands, and his pelvis in metres (x along the ring, z up).

For the game's head layer (#274) each man also gets `head`: `centre` (middle of the skull, the midpoint of the
Head bone, as proxies.py takes it), `top` (the bone's tail), `tilt` in degrees as pairArt.ts rotates a head
(0 upright, +90 lying with the crown to the right of the screen, screen y down) and `left` (1 when the face
points screen-left once the head is turned upright; the game mirrors the head then), and `toward` (-1..1: how
far the face turns to the camera; under about -0.5 the back of his head is what shows). `mat` is the point on
the mat (z = 0) under his pelvis. Per key, `mat0` is the ring's centre on the mat and `targets` the screen
points of the move's grip targets (setup.targets). DIR/AB_kNNN_ids.png shows both men together in flat colour
(A pure red, B pure blue), so where the two solo pictures overlap it says whose body is in front.
"""

import math

import argparse
import json
import os
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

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


ID_COLOURS = {'A': (1.0, 0.0, 0.0, 1.0), 'B': (0.0, 0.0, 1.0, 1.0)}


def flat(name, rgba):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    em, out = nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeOutputMaterial')
    em.inputs['Color'].default_value = rgba
    nt.links.new(em.outputs[0], out.inputs['Surface'])
    return m


def render_ids(sc, body, path):
    """Both men together in flat colours (A red, B blue): who is in front wherever they overlap (#273)."""
    old = {w: body[w].material_slots[0].material for w in body}
    for w in body:
        body[w].material_slots[0].material = flat(f'KeyposeID_{w}', ID_COLOURS[w])
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for w in body:
        body[w].material_slots[0].material = old[w]


FWD_OBJ = Vector((0, -1, 0))  # a wrestler faces -Y in his own (object) frame; see posing.axis


def head_info(sc, cam, arm):
    """Head centre, crown, tilt and facing as the game's head layer needs them."""
    pb = arm.pose.bones['Head']
    mw = arm.matrix_world
    base, top = mw @ pb.head, mw @ pb.tail
    centre = (base + top) / 2
    b2, t2 = screen(sc, cam, base), screen(sc, cam, top)
    dx, dy = t2[0] - b2[0], t2[1] - b2[1]
    tilt = math.degrees(math.atan2(dx, -dy))
    # the face direction: the body's forward, carried from the rest pose by the head bone's own turn
    rest, posed = pb.bone.matrix_local.to_3x3(), pb.matrix.to_3x3()
    face = (mw.to_3x3() @ (posed @ (rest.inverted() @ FWD_OBJ))).normalized()
    c2, f2 = screen(sc, cam, centre), screen(sc, cam, centre + face * 0.1)
    fx, fy = f2[0] - c2[0], f2[1] - c2[1]
    r = math.radians(tilt)  # undo the tilt: is the face to the left once the head stands upright?
    upright_x = fx * math.cos(r) + fy * math.sin(r)
    to_cam = (cam.matrix_world.translation - centre).normalized()
    return {'centre': c2, 'top': t2, 'tilt': round(tilt, 1), 'left': 1 if upright_x < 0 else 0,
            'toward': round(face.dot(to_cam), 2)}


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
            key['men'][who] = {'points': pts, 'pelvis_m': [round(pel.x, 4), round(pel.z, 4)],
                               'head': head_info(sc, cam, arm[who]),
                               'mat': screen(sc, cam, Vector((pel.x, pel.y, 0.0)))}
        key['mat0'] = screen(sc, cam, Vector((0.0, 0.0, 0.0)))
        key['targets'] = {t['id']: screen(sc, cam, bpy.data.objects[t['id']].matrix_world.translation)
                          for t in spec['setup'].get('targets', [])}
        for who in MEN:
            other = 'B' if who == 'A' else 'A'
            body[other].hide_render = True
            sc.render.filepath = os.path.join(o.out, f'{who}_k{k:03d}.png')
            bpy.ops.render.render(write_still=True)
            body[other].hide_render = False
        render_ids(sc, body, os.path.join(o.out, f'AB_k{k:03d}_ids.png'))
        out['keys'].append(key)
    with open(os.path.join(o.out, 'keys.json'), 'w') as fh:
        json.dump(out, fh, indent=1)
    print('KEYPOSES', len(out['keys']), 'keys to', o.out)


main()
