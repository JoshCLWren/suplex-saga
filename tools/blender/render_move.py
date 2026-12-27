"""Renders a move from wrestlers.blend as raw sprite frames.

Agents: tools/blender/render.sh --a Punch_Jab --b Hit_Head --out /tmp/jab
Without --a/--b each wrestler keeps the action saved in the .blend (what the owner set in Blender).
"""

import argparse
import os
import sys

import bpy


def set_action(obj, name):
    act = bpy.data.actions.get(name)
    if act is None:
        raise SystemExit(f'no action named {name!r}; have: {", ".join(sorted(a.name for a in bpy.data.actions))}')
    obj.animation_data_create()
    obj.animation_data.action = act
    if act.slots:
        obj.animation_data.action_slot = act.slots[0]


def frame_span(objs):
    ends = [o.animation_data.action.frame_range for o in objs if o.animation_data and o.animation_data.action]
    return (int(min(e[0] for e in ends)), int(max(e[1] for e in ends))) if ends else (0, 0)


def render(out_dir, a=None, b=None, step=1, start=None, end=None, rules=None):
    """Render frames; with `rules`, validate the very same scene and frames in this session.

    Returns the validation report (or None)."""
    sc = bpy.context.scene
    A, B = bpy.data.objects['Wrestler_A'], bpy.data.objects['Wrestler_B']
    if a:
        set_action(A, a)
    if b:
        set_action(B, b)
    f0, f1 = frame_span([A])
    f0 = f0 if start is None else start
    f1 = f1 if end is None else end
    raw = os.path.join(out_dir, 'raw')
    os.makedirs(raw, exist_ok=True)
    for old in os.listdir(raw):
        os.remove(os.path.join(raw, old))
    n = 0
    for f in range(f0, f1 + 1, step):
        sc.frame_set(f)
        sc.render.filepath = os.path.join(raw, f'f{n:03d}.png')
        bpy.ops.render.render(write_still=True)
        n += 1
    print('RENDERED', n, 'frames to', raw)
    if not rules:
        return None
    import json
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import validate
    here = os.path.dirname(os.path.abspath(__file__))
    path = rules if os.path.isabs(rules) else os.path.join(here, rules)
    rep = validate.run(json.load(open(path)), out_dir, range(f0, f1 + 1, step))
    print('\n'.join(validate.report_lines(rep)))
    return rep


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--out', required=True)
    p.add_argument('--a')
    p.add_argument('--b')
    p.add_argument('--step', type=int, default=1)
    p.add_argument('--start', type=int)
    p.add_argument('--end', type=int)
    p.add_argument('--rules', help='validate the rendered frames against this rules file')
    p.add_argument('--move', help='build this move spec (moves/X.json) first, in this session')
    o = p.parse_args(argv)
    if o.move:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import movespec
        spec = movespec.load(o.move)
        movespec.build(spec)
        o.a, o.b = o.a or spec['actions']['A'], o.b or spec['actions']['B']
        o.rules = o.rules or spec.get('rules')
    rep = render(o.out, o.a, o.b, o.step, o.start, o.end, o.rules)
    sys.exit(0 if rep is None or rep['summary']['pass'] else 3)
