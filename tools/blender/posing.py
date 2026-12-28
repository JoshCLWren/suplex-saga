"""Helpers for writing moves as key poses in wrestlers.blend.

Directions are in the wrestler's own frame: fwd (where he faces), up, left. Angles are degrees.
Wrestler A stands on the left facing right (+X); B on the right facing left.
"""

import math

import bpy
from mathutils import Matrix, Quaternion, Vector

WORLD_Y = Vector((0, 1, 0))

# Recording: when RECORD is a list, every top-level posing step is appended to it as
# (actor, [op, args...]) so a move script can be written out as a move spec (movespec.py).
# World points are stored relative to the other man's upper spine, in his frame (fwd, up, left).
RECORD = None
_depth = [0]
OPS_RAW = {}


def _actor(ob):
    return ob.name.rsplit('_', 1)[-1]


def _other(ob):
    return bpy.data.objects['Wrestler_' + ('B' if _actor(ob) == 'A' else 'A')]


def to_ref(ob, point, ref_bone='spine_03'):
    """World point -> [fwd, up, left] from the other man's `ref_bone`, in his frame."""
    ref = _other(ob)
    d = Vector(point) - bone_world(ref, ref_bone)
    return [round(d.dot(axis(ref, n)), 7) for n in ('fwd', 'up', 'left')]


def from_ref(ob, offset, ref_bone='spine_03'):
    ref = _other(ob)
    return bone_world(ref, ref_bone) + sum((axis(ref, n) * v for n, v in zip(('fwd', 'up', 'left'), offset)), Vector())


def recorded(fn):
    OPS_RAW[fn.__name__] = fn

    def wrap(ob, *args, **kw):
        top = _depth[0] == 0
        if top and RECORD is not None:
            RECORD.append((_actor(ob), _op(fn.__name__, ob, args, kw)))
        _depth[0] += 1
        try:
            return fn(ob, *args, **kw)
        finally:
            _depth[0] -= 1
    wrap.__name__, wrap.__doc__ = fn.__name__, fn.__doc__
    return wrap


def _num(v):
    return round(float(v), 7)


def _op(name, ob, args, kw):
    import inspect
    sig = inspect.signature(OPS_RAW[name])
    b = sig.bind(ob, *args, **kw)
    b.apply_defaults()
    a = dict(list(b.arguments.items())[1:])
    if name in ('place_by_bone', 'move_bone_to', 'slide_bone_x_to'):
        a['target'] = to_ref(ob, a['target'])
    if name == 'plant' and a['ground'] is None:
        a['ground'] = REST_BALL_Z
    if name == 'plant':
        a['bones'] = list(a['bones'])
    if name == 'rest_on_mat':
        a.pop('body_name')
    return [name] + [_num(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else v for v in a.values()]



def wrestler(name):
    ob = bpy.data.objects['Wrestler_' + name]
    ob.rotation_mode = 'QUATERNION'
    ob.animation_data_create()
    return ob


def new_action(ob, name):
    old = bpy.data.actions.get(name)
    if old:
        bpy.data.actions.remove(old)
    for k in [k for k in _LAST_Q if k[0] == ob.name]:
        del _LAST_Q[k]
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


@recorded
def relax_arms(ob):
    """Arms down by the sides with soft elbows, instead of the model's T-pose."""
    for s, out in (('l', 1), ('r', -1)):
        aim(ob, 'upperarm_' + s, fwd=0.12, up=-1.0, left=0.28 * out)
        aim(ob, 'lowerarm_' + s, fwd=0.55, up=-1.0, left=0.1 * out)


def base_yaw(ob):
    """Facing yaw at the bell: A faces +X, B faces -X."""
    return math.radians(90) if ob.name.endswith('_A') else math.radians(-90)


@recorded
def place(ob, x, z=0.0, flip=0.0):
    """Stand the wrestler with his feet at (x, 0, z), rotated `flip` degrees about the ring's depth axis.

    Negative flip tips A backward (head toward -X) and turns B forward over toward A: the suplex direction.
    """
    spin = Quaternion(WORLD_Y, math.radians(flip))
    ob.rotation_quaternion = spin @ Quaternion((0, 0, 1), base_yaw(ob))
    ob.location = (x, 0, z)
    bpy.context.view_layer.update()


@recorded
def turn(ob, deg):
    """Turn the man on the spot about the vertical, `deg` degrees towards his left (negative: towards his right).

    A faces +X, so -90 turns him to face the camera."""
    ob.rotation_quaternion = Quaternion((0, 0, 1), math.radians(deg)) @ ob.rotation_quaternion
    bpy.context.view_layer.update()


@recorded
def shift(ob, dx, dy, dz):
    """Move the whole man by a fixed amount in the ring (metres): an absolute placement, not measured from the
    other man."""
    ob.location = Vector(ob.location) + Vector((dx, dy, dz))
    bpy.context.view_layer.update()


@recorded
def roll(ob, deg):
    """Tip the whole man about the ring's length (x) axis; + tips him towards the camera."""
    ob.rotation_quaternion = Quaternion((1, 0, 0), math.radians(deg)) @ ob.rotation_quaternion
    bpy.context.view_layer.update()


FIST = {'01': 75, '02': 95, '03': 65}  # finger joint curl, degrees
THUMB = {'01': 20, '02': 35, '03': 40}


@recorded
def fist(ob, side, amount=1.0):
    """Close a hand into a fist (side 'l' or 'r'); amount 0..1. Fingers curl about their own x axis."""
    for finger in ('index', 'middle', 'ring', 'pinky'):
        for joint, deg in FIST.items():
            pb = ob.pose.bones[f'{finger}_{joint}_{side}']
            pb.rotation_quaternion = Quaternion((1, 0, 0), math.radians(deg * amount)) @ pb.rotation_quaternion
    for joint, deg in THUMB.items():
        pb = ob.pose.bones[f'thumb_{joint}_{side}']
        pb.rotation_quaternion = Quaternion((1, 0, 0), math.radians(deg * amount)) @ pb.rotation_quaternion
    bpy.context.view_layer.update()


@recorded
def move_bone_to(ob, bone, target):
    """Move the whole man, keeping his pose, so `bone`'s head sits on world point `target`."""
    here = bone_world(ob, bone)
    ob.location = Vector(ob.location) + (Vector(target) - here)
    bpy.context.view_layer.update()


@recorded
def slide_bone_x_to(ob, bone, target):
    """Slide the man along the ring (x only) so `bone`'s head is level with `target`."""
    here = bone_world(ob, bone)
    ob.location = Vector(ob.location) + Vector((target[0] - here.x, 0, 0))
    bpy.context.view_layer.update()


@recorded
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


@recorded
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


@recorded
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


_LAST_Q = {}


def _continuous(owner, slot):
    """Keep a quaternion in the same hemisphere as the last one keyed for this slot.

    q and -q are the same rotation, but keys that flip sign interpolate the long way round: a man turning past
    180 degrees would spin through a wrong pose (or off the screen) between two keys."""
    q = owner.rotation_quaternion
    last = _LAST_Q.get(slot)
    if last is not None and last.dot(q) < 0:
        owner.rotation_quaternion = -q
    _LAST_Q[slot] = owner.rotation_quaternion.copy()


def key(ob, frame, constraints=()):
    _continuous(ob, (ob.name, None))
    for pb in ob.pose.bones:
        _continuous(pb, (ob.name, pb.name))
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


@recorded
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


@recorded
def rest_on_mat(ob, body_name, lift=0.0, only_if_below=False):
    """Shift the man so his lowest mesh point sits on the mat (plus `lift`); with only_if_below, just lift him out."""
    import proxies
    low = float(proxies._mesh_world(bpy.data.objects[body_name])[:, 2].min())
    if only_if_below and low >= lift:
        return
    ob.location = Vector(ob.location) + Vector((0, 0, lift - low))
    bpy.context.view_layer.update()



@recorded
def root_pose(ob, options):
    """Rotate around a bone, preserving its world point unless the sheet supplies one."""
    bone = options.get('anchor', 'pelvis')
    point = options.get('world', bone_world(ob, bone))
    base = ob.rotation_quaternion.copy()
    if options.get('absolute'):
        base = Quaternion((0, 0, 1), base_yaw(ob))
    yaw = Quaternion((0, 0, 1), math.radians(options.get('yaw', 0)))
    pitch = Quaternion(WORLD_Y, math.radians(options.get('pitch', 0)))
    bank = Quaternion((1, 0, 0), math.radians(options.get('roll', 0)))
    ob.rotation_quaternion = yaw @ pitch @ bank @ base
    bpy.context.view_layer.update()
    move_bone_to(ob, bone, point)


def direction(ob, components):
    forward, up, left = components
    return axis(ob, 'fwd') * forward + axis(ob, 'up') * up + axis(ob, 'left') * left


@recorded
def leg_support(ob, legs):
    """Set each leg independently, then align the selected support with the mat."""
    from families.common import two_bone
    contacts = []
    for side, leg in legs.items():
        thigh, calf, foot = (name + '_' + side for name in ('thigh', 'calf', 'foot'))
        if 'ankle' in leg:
            two_bone(ob, thigh, calf, foot, Vector(leg['ankle']), direction(ob, leg.get('pole', [1, 0, 0])))
        for name, bone in [('thigh', thigh), ('calf', calf), ('foot', foot)]:
            if name in leg:
                aim(ob, bone, *leg[name])
        mode = leg.get('support', 'free')
        if mode != 'free':
            contact = {'foot': 'ball_' + side, 'knee': calf}[mode]
            contacts.append((contact, leg.get('height', 0.03 if mode == 'foot' else 0.07)))
    if contacts:
        dz = max(height - bone_world(ob, bone).z for bone, height in contacts)
        shift(ob, 0, 0, dz)


@recorded
def hand_pose(ob, side, target, hand):
    """Reach a posed bone on either man, with an optional partial reach and finger reset."""
    from families.common import two_bone
    owner = wrestler(target['on'])
    point = bone_world(owner, target['bone']) + direction(owner, hand.get('offset', target['offset']))
    wrist = 'hand_' + side
    amount = hand.get('influence', 1)
    if amount:
        pole = direction(ob, hand.get('pole', [0, -1, 0]))
        point = bone_world(ob, wrist).lerp(point, amount)
        two_bone(ob, 'upperarm_' + side, 'lowerarm_' + side, wrist, point, pole)
    if 'aim' in hand:
        aim(ob, wrist, *hand['aim'])
    if 'open' in hand:
        for finger in ('index', 'middle', 'ring', 'pinky', 'thumb'):
            for joint in FIST:
                ob.pose.bones[f'{finger}_{joint}_{side}'].rotation_quaternion = Quaternion()
        fist(ob, side, 1 - hand['open'])


@recorded
def pose(ob, root, rot, bones):
    """Set the man's ring placement and every bone that moved, from world transforms.

    `root` is his world position and `rot` his world quaternion ([x, y, z, w]); `bones` maps a bone name to its
    world quaternion, or to [pos x, y, z, quat x, y, z, w] when the bone also moves off its rest spot.
    """
    ob.location = Vector(root)
    ob.rotation_quaternion = Quaternion(rot)
    bpy.context.view_layer.update()
    inv = ob.matrix_world.to_quaternion().inverted()
    origin = Vector(ob.location)
    for pb in ob.pose.bones:
        v = bones.get(pb.name)
        if not v:
            continue
        if len(v) > 4:
            arm_pos = inv @ (Vector(v[:3]) - origin)
            arm_rot = inv @ Quaternion(v[3:7])
        else:
            arm_pos = pb.matrix.translation.copy()
            arm_rot = inv @ Quaternion(v)
        m = arm_rot.to_matrix().to_4x4()
        m.translation = arm_pos
        pb.matrix = m
        bpy.context.view_layer.update()
