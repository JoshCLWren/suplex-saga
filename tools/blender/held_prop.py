"""One rigid assembly riding a hand target, with its swing authored in ring space."""

import math

import bpy


def setup(spec, targets):
    scene = bpy.context.scene
    for ob in list(scene.objects):
        if ob.get('saga_prop'):
            mesh = ob.data
            bpy.data.objects.remove(ob, do_unlink=True)
            if mesh and not mesh.users:
                bpy.data.meshes.remove(mesh)

    prop = spec['setup'].get('prop')
    if not prop:
        return

    def node(name, parent=None):
        ob = bpy.data.objects.new('SagaProp.' + name, None)
        scene.collection.objects.link(ob)
        ob['saga_prop'] = True
        ob.parent = parent
        return ob

    # Inherit translation from the palm even between keys. Cancel wrist twist
    # before applying the grip offset, so the rail always passes through the fist.
    swing = node('swing')
    pivot = node('pivot', targets[prop['target']])
    pivot.constraints.new('COPY_ROTATION').target = swing
    body = node('body', pivot)
    steel = bpy.data.materials.get('SagaProp.steel') or bpy.data.materials.new('SagaProp.steel')
    steel.use_nodes = True
    shader = steel.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (.32, .42, .58, 1)
    shader.inputs['Emission Color'].default_value = (.13, .18, .26, 1)
    shader.inputs['Emission Strength'].default_value = 1
    for center, size in prop['boxes']:
        bpy.ops.mesh.primitive_cube_add(size=1)
        box = bpy.context.object
        box.name = 'SagaProp.part'
        box['saga_prop'] = True
        box.data.materials.append(steel)
        box.parent = body
        box.location = center
        box.dimensions = size
    for key in spec['keys']:
        pose = key['prop']
        swing.rotation_euler = tuple(map(math.radians, pose['rotation']))
        body.location = tuple(-x for x in pose['grip'])
        swing.keyframe_insert('rotation_euler', frame=key['frame'])
        body.keyframe_insert('location', frame=key['frame'])
