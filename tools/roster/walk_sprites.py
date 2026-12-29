"""Renders one man's map frames (idle plus 24 walk steps, side on, facing right) into one strip.

Run: blender -b --factory-startup -P tools/roster/walk_sprites.py -- animated.glb out.png
`animated.glb` is an OpenGame model with animations.
"""

import math
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Vector

SRC, OUT = sys.argv[sys.argv.index('--') + 1:]
W, H, STEPS = 240, 320, 24
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
for o in bpy.data.objects:
    if o.type == 'MESH' and not o.find_armature():
        o.hide_render = True

scene = bpy.context.scene
camera = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(camera)
scene.camera = camera
camera.data.type = 'ORTHO'
camera.data.ortho_scale = 2.1
camera.rotation_euler = (math.radians(90), 0, math.radians(-75))  # side on, turned a little to the front
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'TEXTURE'
scene.view_settings.view_transform = 'Standard'
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = W, H

strip = np.zeros((H, W * (STEPS + 1), 4), dtype=np.float32)
hips = next(b for b in arm.pose.bones if b.name.endswith('Hips'))
tmp = tempfile.mkdtemp()
frames = [('standing_idle', 0.0)] + [('standard_walk', i / STEPS) for i in range(STEPS)]
for n, (name, t) in enumerate(frames):
    action = next(a for a in bpy.data.actions if a.name.startswith(name))
    arm.animation_data_create()
    arm.animation_data.action = action
    if action.slots:
        arm.animation_data.action_slot = action.slots[0]
    start, end = action.frame_range
    scene.frame_set(int(start + t * (end - start)))
    at = arm.matrix_world @ hips.head
    look = camera.rotation_euler.to_matrix() @ Vector((0, 0, 8))
    camera.location = Vector((at.x, at.y, 0.98)) + look
    scene.render.filepath = f'{tmp}/{n}.png'
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(scene.render.filepath)
    strip[:, n * W:(n + 1) * W] = np.array(image.pixels[:], dtype=np.float32).reshape(H, W, 4)

sheet = bpy.data.images.new('strip', W * (STEPS + 1), H, alpha=True)
sheet.pixels = strip.ravel()
sheet.filepath_raw = OUT
sheet.file_format = 'PNG'
sheet.save()
# The page slides him at the speed his feet move, or they skate: one cycle covers twice the reach of a foot.
foot = next(b for b in arm.pose.bones if b.name.endswith('LeftFoot'))
walk = next(a for a in bpy.data.actions if a.name.startswith('standard_walk'))
arm.animation_data.action = walk
if walk.slots:
    arm.animation_data.action_slot = walk.slots[0]
start, end = (int(v) for v in walk.frame_range)
reach = []
for f in range(start, end + 1):
    scene.frame_set(f)
    reach.append(-(arm.matrix_world.to_3x3() @ (foot.head - hips.head)).y)
print('STRIDE', 2 * (max(reach) - min(reach)), 'SECONDS', (end - start) / scene.render.fps)
print('WROTE', OUT)
