"""Measures the exported GLB clips against the constraint-built moves, every move and every bone.

Run: blender -b tools/blender/wrestlers.blend -P tools/blender/check_glb.py [-- [move ...] [--glb path] [--tol-mm 0.5]]

For each built move it builds the spec (IK grips live), samples each bone's head and tail on every frame,
then imports the GLB and samples the same frames from the exported clip. Reports the largest mismatch per
move and bone and exits 1 when any bone differs by more than the tolerance.
"""

import argparse
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
GLB = os.path.join(ROOT, 'assets', '3d', 'match', 'wrestler.glb')


sys.path.insert(0, HERE)
import movespec  # noqa: E402
import proportions  # noqa: E402


def built_moves():
    out = []
    for name in sorted(os.listdir(os.path.join(HERE, 'moves'))):
        if not name.endswith('.json') or name.endswith('.sheet.json') or name.endswith('.rules.json'):
            continue
        out.append(name[:-5])
    return out


def set_action(arm, action):
    arm.animation_data_create()
    arm.animation_data.action = action
    if action.slots:
        arm.animation_data.action_slot = action.slots[0]


def sample(arm, action, frames):
    set_action(arm, action)
    out = {}
    for f in frames:
        bpy.context.scene.frame_set(f)
        bpy.context.view_layer.update()
        depsgraph = bpy.context.evaluated_depsgraph_get()
        ev = arm.evaluated_get(depsgraph)
        mw = ev.matrix_world
        out[f] = {pb.name: (mw @ pb.head, mw @ pb.tail) for pb in ev.pose.bones}
    return out


def build_reference(move_ids):
    ref = {}
    men = {'A': bpy.data.objects['Wrestler_A'], 'B': bpy.data.objects['Wrestler_B']}
    for side, arm in men.items():
        proportions.shape_match_body(arm, bpy.data.objects['Body_' + side])
    for move_id in move_ids:
        spec = movespec.load(os.path.join(HERE, 'moves', move_id + '.json'))
        movespec.build(spec)
        for side, arm in men.items():
            act = bpy.data.actions.get(spec['actions'][side])
            if not act:
                raise SystemExit(f'check_glb: missing action {spec["actions"][side]}')
            start, end = (int(round(v)) for v in act.frame_range)
            frames = list(range(start, end + 1))
            ref[(move_id, side)] = {'start': start, 'frames': frames,
                                    'poses': sample(arm, act, frames)}
    return ref


def clear_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for act in list(bpy.data.actions):
        bpy.data.actions.remove(act)
    for mesh in list(bpy.data.meshes):
        bpy.data.meshes.remove(mesh)


def find_action(clip):
    exact = bpy.data.actions.get(clip)
    if exact:
        return exact
    candidates = [a for a in bpy.data.actions if clip in a.name]
    if not candidates:
        raise SystemExit(f'check_glb: no exported action for {clip}; have {[a.name for a in bpy.data.actions]}')
    return candidates[0]


def imported_arms():
    arms = {'A': bpy.data.objects.get('Wrestler_A'), 'B': bpy.data.objects.get('Wrestler_B')}
    if arms['A'] and not arms['B']:
        # The game plays both clips on one cloned rig from a single-armature GLB.
        arms['B'] = arms['A']
    if not arms['A']:
        found = [o for o in bpy.data.objects if o.type == 'ARMATURE']
        if not found:
            raise SystemExit('check_glb: GLB has no imported armatures')
        arms = {'A': found[0], 'B': found[1] if len(found) > 1 else found[0]}
    if not arms['B']:
        raise SystemExit('check_glb: GLB has no imported armature for B')
    return arms


def compare(move_ids, ref, tol_mm, glb):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=glb)
    arms = imported_arms()
    worst_all = 0.0
    failed = []
    for move_id in move_ids:
        move_worst = (0.0, '', 0)
        for side, arm in arms.items():
            info = ref[(move_id, side)]
            clip = f'{move_id}_{side}'
            if arm is None:
                raise SystemExit('check_glb: GLB has no imported armatures')
            act = find_action(clip)
            imp_start, imp_end = (int(round(v)) for v in act.frame_range)
            imp_frames = list(range(imp_start, imp_end + 1))
            if len(imp_frames) != len(info['frames']):
                failed.append(f'{clip}: {len(imp_frames)} frames exported, {len(info["frames"])} built')
            imp = sample(arm, act, imp_frames)
            for i, frame in enumerate(info['frames']):
                if i >= len(imp_frames):
                    break
                built = info['poses'][frame]
                played = imp[imp_frames[i]]
                for bone, (b_head, b_tail) in built.items():
                    if bone not in played:
                        failed.append(f'{clip}: bone {bone} missing from GLB')
                        continue
                    p_head, p_tail = played[bone]
                    d = max((b_head - p_head).length, (b_tail - p_tail).length) * 1000.0
                    if d > move_worst[0]:
                        move_worst = (d, f'{side}.{bone}', frame)
                    if d > worst_all:
                        worst_all = d
        flag = 'FAIL' if move_worst[0] > tol_mm else 'ok'
        print(f'{flag:4} {move_id:22} worst {move_worst[0]:8.3f} mm  {move_worst[1]} @ frame {move_worst[2]}')
        if move_worst[0] > tol_mm:
            failed.append(f'{move_id}: {move_worst[0]:.3f} mm at {move_worst[1]} frame {move_worst[2]}')
    print(f'WORST {worst_all:.3f} mm over {len(move_ids)} moves x {len(arms)} men')
    if failed:
        print('FAILED:\n  ' + '\n  '.join(failed))
        raise SystemExit(1)
    print(f'PASS: every built move matches its exported GLB within {tol_mm} mm')


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('moves', nargs='*')
    p.add_argument('--glb', default=GLB)
    p.add_argument('--tol-mm', type=float, default=0.5)
    o = p.parse_args(argv)
    glb = o.glb if os.path.isabs(o.glb) else os.path.join(ROOT, o.glb)
    ids = o.moves or built_moves()
    ref = build_reference(ids)
    compare(ids, ref, o.tol_mm, glb)


if __name__ == '__main__':
    main()
