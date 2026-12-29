"""Renders one fitted character doing a suplex in the ring, as an animated WebP.

Run: blender -b --factory-startup -P tools/roster/move_clip.py -- man.glb partner.glb out.webp
"""

import math
import os
import subprocess
import sys
import tempfile

import bpy
from mathutils import Vector

MAN, PARTNER, OUT = sys.argv[sys.argv.index('--') + 1:]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CLIPS = os.path.join(ROOT, 'assets', '3d', 'match', 'wrestler.glb')
ARENA = os.path.join(ROOT, 'assets', 'backgrounds', 'arena_indie.webp')
MOVE, FRAMES, SIZE = 'vertical_suplex', 36, 360


def load(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return list(set(bpy.data.objects) - before)


def paint(obj, colour):
    material = bpy.data.materials.new('ring')
    material.diffuse_color = (*colour, 1)
    obj.data.materials.append(material)


def box(size, at, colour):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    bpy.context.object.scale = size
    paint(bpy.context.object, colour)


def ring():
    half = 2.6
    box((5.2, 5.2, 0.4), (0, 0, -0.21), (0.02, 0.05, 0.19))
    box((4.7, 4.7, 0.01), (0, 0, 0), (0.035, 0.1, 0.33))
    for x in (-half, half):
        for y in (-half, half):
            box((0.11, 0.11, 1.35), (x, y, 0.675), (0.7, 0.76, 1))
            box((0.22, 0.22, 0.34), (x, y, 0.95), (0.5, 0.02, 0.04))
    # no rope on the camera's side (-y): it would cross the men
    for h in (0.46, 0.76, 1.06):
        box((5.2, 0.04, 0.04), (0, half, h), (0.45, 0.55, 0.85))
        for x in (-half, half):
            box((0.04, 5.2, 0.04), (x, 0, h), (0.45, 0.55, 0.85))


bpy.ops.wm.read_factory_settings(use_empty=True)
for obj in load(CLIPS):
    obj.hide_render = True
actions = list(bpy.data.actions)
men = []
for path in (MAN, PARTNER):
    objects = load(path)
    for obj in objects:
        if obj.type == 'MESH' and not obj.find_armature():
            obj.hide_render = True
    men.append(next(o for o in objects if o.type == 'ARMATURE'))
for arm, side in zip(men, 'AB'):
    action = next(a for a in actions if a.name.startswith(f'{MOVE}_{side}'))
    arm.animation_data_create()
    arm.animation_data.action = action
    if action.slots:
        arm.animation_data.action_slot = action.slots[0]
ring()

scene = bpy.context.scene
camera = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(camera)
scene.camera = camera
camera.data.angle = math.radians(32)
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'TEXTURE'
scene.view_settings.view_transform = 'Standard'
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = SIZE

start, end = (int(v) for v in men[0].animation_data.action.frame_range)
times = [start + round(i * (end - start) / (FRAMES - 1)) for i in range(FRAMES)]
# Where the two men are in each frame, so the camera can stay on them.
spans = []
for f in times:
    scene.frame_set(f)
    points = [arm.matrix_world @ bone.head for arm in men for bone in arm.pose.bones]
    xs = [p.x for p in points]
    spans.append(((min(xs) + max(xs)) / 2, max(2.6, max(xs) - min(xs) + 0.8), max(2.6, max(p.z for p in points) + 0.9)))

# Play the whole move in the middle of the ring.
lo = hi = 0.0
for f in times:
    scene.frame_set(f)
    xs = [(arm.matrix_world @ bone.head).x for arm in men for bone in arm.pose.bones]
    lo, hi = min(lo, *xs), max(hi, *xs)
shift = -(lo + hi) / 2
for arm in men:
    arm.location.x += shift
spans = [(x + shift, wide, tall) for x, wide, tall in spans]

half = math.tan(math.radians(16))
with tempfile.TemporaryDirectory(prefix='clip_') as tmp:
    for n, f in enumerate(times):
        near = spans[max(0, n - 3):n + 4]
        x, wide, tall = (sum(s[i] for s in near) / len(near) for i in range(3))
        far = max(tall, wide) / (2 * half)
        camera.location = Vector((x, -far, tall * 0.62))
        look = Vector((x, 0, tall * 0.38)) - camera.location
        camera.rotation_euler = look.to_track_quat('-Z', 'Y').to_euler()
        scene.frame_set(f)
        scene.render.filepath = f'{tmp}/f{n:03d}.png'
        bpy.ops.render.render(write_still=True)
    fps = FRAMES / ((end - start) / scene.render.fps)
    subprocess.run([
        'ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-framerate', f'{fps:.3f}', '-i', ARENA, '-framerate', f'{fps:.3f}', '-i', f'{tmp}/f%03d.png',
        '-filter_complex',
        f'[0]scale=-2:{SIZE},crop={SIZE}:{SIZE},eq=brightness=-0.12[bg];[bg][1]overlay=shortest=1',
        '-c:v', 'libwebp_anim', '-quality', '55', '-loop', '0', OUT,
    ], check=True)
print('WROTE', OUT)
