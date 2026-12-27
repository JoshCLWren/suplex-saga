"""Every bone's world head and tail, every frame, for the two wrestlers' current actions; or compare two dumps.

blender -b wrestlers.blend -P tools/blender/pose_dump.py -- --out dump.json [--a ACTION --b ACTION]
python3 tools/blender/pose_dump.py --compare base.json other.json   (exits 1 if any point moved > 0.1 mm)
"""

import argparse
import gzip
import json
import sys


def _read(path):
    with (gzip.open(path, 'rt') if path.endswith('.gz') else open(path)) as fh:
        return json.load(fh)


def dump(path, a=None, b=None):
    import bpy
    sc = bpy.context.scene
    obs = {n: bpy.data.objects['Wrestler_' + n] for n in 'AB'}
    for n, act in (('A', a), ('B', b)):
        if act:
            obs[n].animation_data.action = bpy.data.actions[act]
            obs[n].animation_data.action_slot = bpy.data.actions[act].slots[0]
    f0, f1 = obs['A'].animation_data.action.frame_range
    out = {}
    for f in range(int(f0), int(f1) + 1):
        sc.frame_set(f)
        out[f] = {n: {pb.name: [round(v, 7) for v in (*(ob.matrix_world @ pb.head), *(ob.matrix_world @ pb.tail))]
                      for pb in ob.pose.bones} for n, ob in obs.items()}
    with open(path, 'w') as fh:
        json.dump(out, fh)
    print('DUMPED', len(out), 'frames to', path)


def compare(base, other, tol=1e-4):
    x, y = _read(base), _read(other)
    if set(x) != set(y):
        print('FRAMES DIFFER', sorted(set(x) ^ set(y), key=int)[:10])
        return False
    worst, where, bad = 0.0, None, {}
    for f in x:
        for n in x[f]:
            for bone, p in x[f][n].items():
                d = max(abs(u - v) for u, v in zip(p, y[f][n][bone]))
                if d > worst:
                    worst, where = d, (f, n, bone)
                if d > tol:
                    bad[(int(f), n)] = max(bad.get((int(f), n), 0.0), d)
    ok = worst <= tol
    print(f"{'EQUIVALENT' if ok else 'DIFFERENT'}: worst {worst * 1000:.4f} mm at frame/actor/bone {where}, "
          f'{len(x)} frames')
    if bad:
        print('  differs at (frame, actor, worst mm):',
              ', '.join(f'{f}{n} {d * 1000:.0f}' for (f, n), d in sorted(bad.items())[:20]),
              '...' if len(bad) > 20 else '')
    return ok


if __name__ == '__main__':
    if '--compare' in sys.argv:
        i = sys.argv.index('--compare')
        sys.exit(0 if compare(sys.argv[i + 1], sys.argv[i + 2]) else 1)
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--out', required=True)
    p.add_argument('--a')
    p.add_argument('--b')
    o = p.parse_args(argv)
    dump(o.out, o.a, o.b)
