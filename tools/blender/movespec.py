"""Builds a move from its JSON spec (moves/<move>.json) into wrestlers.blend.

blender -b tools/blender/wrestlers.blend -P tools/blender/movespec.py -- moves/snap_suplex.json [--save]

A spec is:
  move, sheet (the anatomy sheet it came from), rules (the validator file), actions {A, B}
  extends: another spec this one builds on; its setup and keys are inherited. A key here with the same
           sheet frame replaces the base key; drop_sheet_frames removes base keys.
  setup.ring: 'corner' adds the turnbuckle, rope anchors and wide camera
  setup.stance: where each man stands while the grip targets are measured
  setup.targets: points on a man's skin: {id, on, bone, offset [fwd, up, left] in metres}
  setup.grips: IK grips: {id, actor, bone, target, chain, elbow [fwd, up, left] (optional)}
  keys: [{sheet, frame, grips {id: influence 0..1}, A: [steps], B: [steps], order (optional, default [A, B]): who
        is posed first, since a point step is measured from the other man as he stands at that moment}]

Each key resets both men and runs their steps in order. Steps (degrees, metres, the man's own frame):
  [place, x, z, tilt]                  stand at (x, z), tipped `tilt` about the ring's depth axis
  [turn, degrees]                      turn on the spot about the vertical, + to his left
  [roll, degrees]                      tip the whole man about the ring's length, + towards the camera
  [shift, dx, dy, dz]                  move the whole man by a fixed amount (metres), not measured from the other
  [root_pose, options]                 orient about a pivot, optionally pin it to a world point
  [leg_support, legs]                  pose legs independently and settle designated contacts
  [hand_pose, side, target, options]   reach a named bone after both actors have been posed (key.finish)
  [relax_arms]                         arms down by the sides
  [fist, side, amount]                 close a hand ('l' or 'r') into a fist, amount 0..1
  [bend, bone, degrees, about]         turn a bone; about=left, + bends forward
  [aim, bone, fwd, up, left]           point a bone along a direction
  [plant, [bones], ground]             lift or lower him so the lowest of `bones` is at `ground`
  [rest_on_mat, lift, only_if_below]   lowest point of his body on the mat (plus lift)
  [place_by_bone, bone, target, tilt]  tip him, then move him so `bone` is at `target`
  [move_bone_to, bone, target]         move him, keeping the pose, so `bone` is at `target`
  [slide_bone_x_to, bone, target]      slide along the ring so `bone` is level with `target`
A target is [fwd, up, left] from the other man's upper spine (spine_03), in his frame.
"""

import json
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import posing  # noqa: E402

STEPS = {'place', 'turn', 'roll', 'shift', 'fist', 'relax_arms', 'bend', 'aim', 'plant', 'rest_on_mat', 'place_by_bone', 'move_bone_to',
         'slide_bone_x_to', 'root_pose', 'leg_support', 'hand_pose'}
POINT_STEPS = {'place_by_bone': 2, 'move_bone_to': 2, 'slide_bone_x_to': 2}


def load(path):
    path = path if os.path.isabs(path) else os.path.join(HERE, path)
    spec = json.load(open(path))
    base = spec.get('extends')
    if not base:
        return spec
    parent = load(base if base.endswith('.json') else f'moves/{base}.json')
    merged = {**parent, **{k: v for k, v in spec.items() if k not in ('keys', 'setup', 'extends')}}
    merged['setup'] = {**parent.get('setup', {}), **spec.get('setup', {})}
    drop = set(spec.get('drop_sheet_frames', []))
    mine = {k['sheet']: k for k in spec.get('keys', [])}
    keys = [mine.pop(k['sheet'], k) for k in parent['keys'] if k['sheet'] not in drop]
    merged['keys'] = sorted(keys + list(mine.values()), key=lambda k: k['sheet'])
    return merged


def check(spec):
    """Problems a spec author can fix, before anything is built."""
    errs = []
    if spec['setup'].get('ring') not in (None, 'corner'):
        errs.append('setup.ring must be corner or null')
    grips = {g['id'] for g in spec['setup'].get('grips', [])}
    targets = {t['id'] for t in spec['setup'].get('targets', [])}
    for g in spec['setup'].get('grips', []):
        if g['target'] not in targets:
            errs.append(f"grip {g['id']}: unknown target {g['target']}")
    frames = [k['frame'] for k in spec['keys']]
    if frames != sorted(set(frames)):
        errs.append('key frames must rise strictly')
    for k in spec['keys']:
        for gid in k.get('grips', {}):
            if gid not in grips:
                errs.append(f"sheet {k['sheet']}: unknown grip {gid}")
        for actor, step in k.get('finish', []):
            if actor not in ('A', 'B') or step[0] != 'hand_pose':
                errs.append(f"sheet {k['sheet']}: invalid finishing step for {actor}")
        for actor in 'AB':
            for step in k.get(actor, []):
                if step[0] not in STEPS:
                    errs.append(f"sheet {k['sheet']} {actor}: unknown step {step[0]}")
    return errs


def run_step(ob, step):
    name, args = step[0], list(step[1:])
    if name not in STEPS:
        raise ValueError(f'unknown pose step {name}')
    if name in POINT_STEPS:
        i = POINT_STEPS[name] - 1
        args[i] = posing.from_ref(ob, args[i])
    if name == 'rest_on_mat':
        args = ['Body_' + posing._actor(ob)] + args
    if name == 'plant':
        args[0] = tuple(args[0])
    getattr(posing, name)(ob, *args)


def build(spec):
    errs = check(spec)
    if errs:
        raise SystemExit('MOVESPEC INVALID:\n  ' + '\n  '.join(errs))
    men = {n: posing.wrestler(n) for n in 'AB'}
    for n, ob in men.items():
        posing.clear_constraints(ob)
        posing.new_action(ob, spec['actions'][n])
    setup = spec['setup']
    import ring_corner
    ring_corner.setup(setup.get('ring') == 'corner')
    for n, ob in men.items():
        posing.reset(ob)
        posing.place(ob, setup['stance'][n], 0, 0)
    targets = {t['id']: posing.surface_target(t['id'], men[t['on']], t['bone'], tuple(t['offset']))
               for t in setup.get('targets', [])}
    import held_prop
    held_prop.setup(spec, targets)
    grips = {}
    for g in setup.get('grips', []):
        grips[g['id']] = (g['actor'], posing.grip_point(men[g['actor']], g['bone'], targets[g['target']],
                                                        chain=g.get('chain', 2), name=g['id'],
                                                        elbow=tuple(g['elbow']) if g.get('elbow') else None))
    for k in spec['keys']:
        for gid, (_actor, c) in grips.items():  # grips first: placing a man on the mat measures these arms
            c.influence = k.get('grips', {}).get(gid, 0.0)
        for n in k.get('order', ['A', 'B']):  # the order the builder posed them: a point step measures the other man
            ob = men[n]
            posing.reset(ob)
            for step in k.get(n, []):
                run_step(ob, step)
        for n, step in k.get('finish', []):  # both target poses are now current
            run_step(men[n], step)
        for n, ob in men.items():
            posing.key(ob, k['frame'], [c for actor, c in grips.values() if actor == n])
    print('MOVESPEC', spec['move'], len(spec['keys']), 'keys over', spec['keys'][-1]['frame'], 'frames')


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    build(load(argv[0]))
    if '--save' in argv:
        bpy.ops.wm.save_mainfile()
