"""Checks a painted match wrestler for arm/chest mesh clipping in the match clips.

Run: blender -b -P tools/blender/check_clipping.py -- [--glb assets/3d/match/painted_a.glb]

Loads the wrestler GLB and the clips from assets/3d/match/wrestler.glb, then counts arm faces that
overlap torso faces and arm vertices sitting on the torso surface for Idle_Loop, quick_jabs_A and
quick_jabs_B. Exits non-zero when any frame clips. Shapes are owned by tools/blender/builds.py; this
script only measures, it never reshapes a body.
"""

import argparse
import os
import sys

import bpy
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
MATCH_DIR = os.path.join(ROOT, 'assets', '3d', 'match')
CLIPS = ('Idle_Loop', 'quick_jabs_A', 'quick_jabs_B')
ARM_PREFIX = ('upperarm_', 'lowerarm_', 'hand_', 'index_', 'middle_', 'pinky_', 'ring_', 'thumb_')
TORSO_PREFIX = ('spine_', 'clavicle_', 'neck_')
NEAR = 0.004


def import_scene(glb):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb)
    arm = bpy.data.objects.get('Wrestler_A')
    body = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(MATCH_DIR, 'wrestler.glb'))
    for o in [o for o in bpy.data.objects if o not in before]:
        o.hide_render = True
        o.hide_viewport = True
    return arm, body, {a.name: a for a in bpy.data.actions}


def face_sets(body):
    names = {g.index: g.name for g in body.vertex_groups}

    def weights(v):
        arm = torso = 0.0
        for g in v.groups:
            n = names[g.group]
            if n.startswith(ARM_PREFIX):
                arm += g.weight
            if n.startswith(TORSO_PREFIX):
                torso += g.weight
        return arm, torso

    w = [weights(v) for v in body.data.vertices]
    arm_v = {i for i, (a, t) in enumerate(w) if a > 0.7}
    torso_v = {i for i, (a, t) in enumerate(w) if t > 0.6}
    arm_polys = [list(p.vertices) for p in body.data.polygons if all(v in arm_v for v in p.vertices)]
    torso_polys = [list(p.vertices) for p in body.data.polygons if all(v in torso_v for v in p.vertices)]
    return arm_v, arm_polys, torso_polys


def bvh(coords, polys):
    verts = []
    faces = []
    index = {}
    for poly in polys:
        face = []
        for vi in poly:
            if vi not in index:
                index[vi] = len(verts)
                verts.append(coords[vi])
            face.append(index[vi])
        faces.append(face)
    return BVHTree.FromPolygons(verts, faces)


def measure(arm, body, acts, arm_v, arm_polys, torso_polys, action, frame):
    act = acts.get(action)
    if not act:
        return None
    arm.animation_data_create()
    arm.animation_data.action = act
    if hasattr(arm.animation_data, 'action_slot') and act.slots:
        arm.animation_data.action_slot = act.slots[0]
    bpy.context.scene.frame_set(frame)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = body.evaluated_get(dg)
    me = ev.to_mesh()
    mw = ev.matrix_world
    coords = [mw @ v.co for v in me.vertices]
    torso = bvh(coords, torso_polys)
    overlaps = len(bvh(coords, arm_polys).overlap(torso))
    near = 0
    for vi in arm_v:
        hit = torso.find_nearest(coords[vi])
        if hit[0] is not None and hit[3] < NEAR:
            near += 1
    ev.to_mesh_clear()
    return overlaps, near


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--glb', default=os.path.join(MATCH_DIR, 'painted_a.glb'))
    args = ap.parse_args(argv)
    arm, body, acts = import_scene(os.path.abspath(args.glb))
    arm_v, arm_polys, torso_polys = face_sets(body)
    bad = 0
    for action in CLIPS:
        act = acts.get(action)
        if not act:
            print('MISSING CLIP', action)
            bad += 1
            continue
        f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
        overlap_frames = near_frames = 0
        worst = (0, 0, 0)
        for frame in range(f0, f1 + 1, 2):
            overlaps, near = measure(arm, body, acts, arm_v, arm_polys, torso_polys, action, frame)
            overlap_frames += overlaps > 0
            near_frames += near > 0
            if (overlaps, near) > worst[:2]:
                worst = (overlaps, near, frame)
        if overlap_frames or near_frames:
            bad += 1
        print(
            f'{action}: frames {f0}-{f1}, clipping frames {overlap_frames}, touching frames {near_frames}, '
            f'worst f{worst[2]} overlaps={worst[0]} near={worst[1]}'
        )
    print('RESULT', 'CLIPPING' if bad else 'CLEAN')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
