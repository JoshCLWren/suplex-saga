"""Static corner in sheet coordinates. Only movespec setup owns these objects."""

import bpy
from mathutils import Vector

PAD_Z = 1.35
RADIUS = 0.025
PREFIX = 'SagaCorner.'


def _prop(name):
    ob = bpy.context.object
    ob.name = PREFIX + name
    ob['saga_corner'] = True
    return ob


def setup(enabled):
    scene = bpy.context.scene
    cam = scene.camera
    if 'corner_camera' in scene:
        old = scene['corner_camera']
        cam.location, cam.data.ortho_scale = old[:3], old[3]
        del scene['corner_camera']
        for ob in list(scene.objects):
            if ob.get('saga_corner'):
                mesh = ob.data
                bpy.data.objects.remove(ob, do_unlink=True)
                if mesh and not mesh.users:
                    bpy.data.meshes.remove(mesh)
    if not enabled:
        return
    scene['corner_camera'] = [*cam.location, cam.data.ortho_scale]
    cam.location = Vector((1.65, 0, 1.6)) + cam.rotation_euler.to_matrix() @ Vector((0, 0, 10))
    cam.data.ortho_scale = 6.0

    bpy.ops.mesh.primitive_cylinder_add(radius=0.09, depth=1.15, location=(0, 0, 0.575))
    _prop('post')
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, PAD_Z - 0.1))
    _prop('pad').dimensions = (0.56, 0.6, 0.2)
    for side, sign in [('near', -1), ('far', 1)]:
        start = Vector((0, 0, PAD_Z - RADIUS))
        delta = Vector((2, sign * 3, 0))
        bpy.ops.mesh.primitive_cylinder_add(radius=RADIUS, depth=delta.length, location=start + delta / 2)
        rope = _prop('rope_' + side)
        rope.rotation_euler = delta.to_track_quat('Z', 'Y').to_euler()
        bpy.ops.object.empty_add(radius=0.05)
        anchor = _prop(side)
        anchor.parent = rope
        anchor.location = (0, 0, -0.35 * delta.length)
    bpy.context.view_layer.update()


def sample():
    """Read the physical pad and rope targets, including after saving and reopening."""
    objects = bpy.context.scene.objects
    if 'corner_camera' not in bpy.context.scene:
        return {}
    pad = objects[PREFIX + 'pad']
    corners = [pad.matrix_world @ Vector(v) for v in pad.bound_box]
    surfaces = {'pad': {'min': list(map(min, zip(*corners))), 'max': list(map(max, zip(*corners)))}}
    for side in ('near', 'far'):
        anchor = objects[PREFIX + side]
        if anchor.parent != objects[PREFIX + 'rope_' + side]:
            raise ValueError(f'Detached {side} rope anchor')
        surfaces[side] = {'point': list(anchor.matrix_world.translation), 'radius': RADIUS}
    return surfaces
