"""Helpers for writing moves as key poses in wrestlers.blend.

Directions are in the wrestler's own frame: fwd (where he faces), up, left. Angles are degrees.
Wrestler A stands on the left facing right (+X); B on the right facing left.
"""

import math

import bpy
from mathutils import Matrix, Quaternion, Vector

WORLD_Y = Vector((0, 1, 0))


def wrestler(name):
    ob = bpy.data.objects['Wrestler_' + name]
    ob.rotation_mode = 'QUATERNION'
    ob.animation_data_create()
    return ob


def new_action(ob, name):
    old = bpy.data.actions.get(name)
    if old:
        bpy.data.actions.remove(old)
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    ob.animation_data.action = act
    if act.slots:
        ob.animation_data.action_slot = act.slots[0]
    return act


def reset(ob):
    for pb in ob.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.matrix_basis = Matrix()
    bpy.context.view_layer.update()


def relax_arms(ob):
    """Arms down by the sides with soft elbows, instead of the model's T-pose."""
    for s, out in (('l', 1), ('r', -1)):
        aim(ob, 'upperarm_' + s, fwd=0.12, up=-1.0, left=0.28 * out)
        aim(ob, 'lowerarm_' + s, fwd=0.55, up=-1.0, left=0.1 * out)


def base_yaw(ob):
    """Facing yaw at the bell: A faces +X, B faces -X."""
    return math.radians(90) if ob.name.endswith('_A') else math.radians(-90)


def place(ob, x, z=0.0, flip=0.0):
    """Stand the wrestler with his feet at (x, 0, z), rotated `flip` degrees about the ring's depth axis.

    Negative flip tips A backward (head toward -X) and turns B forward over toward A: the suplex direction.
    """
    spin = Quaternion(WORLD_Y, math.radians(flip))
    ob.rotation_quaternion = spin @ Quaternion((0, 0, 1), base_yaw(ob))
    ob.location = (x, 0, z)
    bpy.context.view_layer.update()


def place_by_bone(ob, bone, target, flip):
    """Rotate by `flip`, then move the whole man so `bone`'s head sits on world point `target`."""
    place(ob, 0.0, 0.0, flip)
    here = ob.matrix_world @ ob.data.bones[bone].head_local
    ob.location = Vector(ob.location) + (Vector(target) - here)
    bpy.context.view_layer.update()


def axis(ob, name):
    rot = ob.matrix_world.to_quaternion()
    local = {'fwd': Vector((0, -1, 0)), 'up': Vector((0, 0, 1)), 'left': Vector((1, 0, 0))}[name]
    return rot @ local


def bend(ob, bone, deg, about='left'):
    """Turn a bone (and everything below it) by `deg` about one of the wrestler's axes.

    about='left' with positive deg bends forward (chin to chest); negative arches back.
    """
    pb = ob.pose.bones[bone]
    a = axis(ob, about)
    w = ob.matrix_world @ pb.matrix
    q = Quaternion(a, math.radians(deg))
    rot = (q @ w.to_quaternion()).to_matrix().to_4x4()
    new = Matrix.Translation(w.to_translation()) @ rot
    pb.matrix = ob.matrix_world.inverted() @ new
    bpy.context.view_layer.update()


def aim(ob, bone, fwd=0.0, up=0.0, left=0.0):
    """Point a bone (head to tail) along a direction given in the wrestler's own frame."""
    pb = ob.pose.bones[bone]
    want = (axis(ob, 'fwd') * fwd + axis(ob, 'up') * up + axis(ob, 'left') * left).normalized()
    w = ob.matrix_world @ pb.matrix
    cur = (w.to_quaternion() @ Vector((0, 1, 0))).normalized()
    q = cur.rotation_difference(want)
    rot = (q @ w.to_quaternion()).to_matrix().to_4x4()
    pb.matrix = ob.matrix_world.inverted() @ (Matrix.Translation(w.to_translation()) @ rot)
    bpy.context.view_layer.update()


def grip(ob, bone, target_ob, target_bone, chain=2, name=None):
    """Pin `bone`'s tail to the other man's bone with IK; returns the constraint (key its influence)."""
    pb = ob.pose.bones[bone]
    c = pb.constraints.new('IK')
    c.name = name or f'grip_{target_bone}'
    c.target, c.subtarget, c.chain_count = target_ob, target_bone, chain
    return c


def key(ob, frame, constraints=()):
    ob.keyframe_insert('location', frame=frame)
    ob.keyframe_insert('rotation_quaternion', frame=frame)
    for pb in ob.pose.bones:
        pb.keyframe_insert('rotation_quaternion', frame=frame)
        pb.keyframe_insert('location', frame=frame)
    for c in constraints:
        c.keyframe_insert('influence', frame=frame)


def clear_constraints(ob):
    for pb in ob.pose.bones:
        for c in list(pb.constraints):
            pb.constraints.remove(c)


def bone_world(ob, bone):
    return ob.matrix_world @ ob.pose.bones[bone].head


def plant(ob, bones=('ball_l', 'ball_r'), ground=None):
    """Move the whole man up or down so the lowest of `bones` sits on the mat (stops floating feet)."""
    if ground is None:
        ground = REST_BALL_Z
    low = min(bone_world(ob, b).z for b in bones)
    ob.location = Vector(ob.location) + Vector((0, 0, ground - low))
    bpy.context.view_layer.update()


REST_BALL_Z = 0.03  # ball-of-foot bone height when standing; measured by measure_rest()


def measure_rest(ob):
    global REST_BALL_Z
    reset(ob)
    place(ob, 0, 0, 0)
    REST_BALL_Z = min(bone_world(ob, 'ball_l').z, bone_world(ob, 'ball_r').z)
    return REST_BALL_Z


def surface_target(name, target_ob, bone, offset):
    """An empty riding `bone` at the body's surface: `offset` is (fwd, up, left) metres in the target man's frame,
    measured from the bone's head in the current pose. Grip a surface, not the middle of a spine."""
    old = bpy.data.objects.get(name)
    if old:
        bpy.data.objects.remove(old, do_unlink=True)
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.05
    bpy.context.scene.collection.objects.link(e)
    e.parent, e.parent_type, e.parent_bone = target_ob, 'BONE', bone
    p = bone_world(target_ob, bone) + axis(target_ob, 'fwd') * offset[0] + axis(target_ob, 'up') * offset[1] \
        + axis(target_ob, 'left') * offset[2]
    bpy.context.view_layer.update()
    e.matrix_world = Matrix.Translation(p)
    bpy.context.view_layer.update()
    return e


def grip_point(ob, bone, empty, chain=2, name=None, elbow=None):
    """IK to a surface empty. `elbow` (fwd, up, left) in this man's frame says where the elbow points, so the arm
    goes around the other body instead of through it."""
    c = ob.pose.bones[bone].constraints.new('IK')
    c.name = name or 'grip_' + empty.name
    c.target, c.chain_count = empty, chain
    if elbow:
        pole = surface_target(c.name + '_elbow', ob, 'spine_03', elbow)
        c.pole_target, c.pole_angle = pole, 0.0
    return c


def rest_on_mat(ob, body_name, lift=0.0, only_if_below=False):
    """Shift the man so his lowest mesh point sits on the mat (plus `lift`); with only_if_below, just lift him out."""
    import proxies
    low = float(proxies._mesh_world(bpy.data.objects[body_name])[:, 2].min())
    if only_if_below and low >= lift:
        return
    ob.location = Vector(ob.location) + Vector((0, 0, lift - low))
    bpy.context.view_layer.update()
