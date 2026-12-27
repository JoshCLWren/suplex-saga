"""Validates the move currently set on the wrestlers against a rules file.

blender -b tools/blender/wrestlers.blend -P tools/blender/validate.py -- --rules moves/snap_suplex.rules.json --out DIR
Writes DIR/validation.json. tools/blender/annotate.py then marks the failing frames on the rendered sprites.
"""

import argparse
import json
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import proxies  # noqa: E402
import rules  # noqa: E402


def frame_span():
    A = bpy.data.objects['Wrestler_A']
    f0, f1 = A.animation_data.action.frame_range
    return range(int(f0), int(f1) + 1)


def report_lines(rep):
    s = rep['summary']
    yield f"VALIDATION {'PASS' if s['pass'] else 'FAIL'}: {s['errors']} errors, {s['warnings']} warnings"
    for r in rep['results']:
        yield f"  {r['severity'].upper():7} {r['rule']} [{r['id']}] {len(r['frames'])} frames {r['frames']}: {r['detail']}"


def run(spec, out_dir, frames=None):
    raised = any('surface' in w for key in ('support', 'planted') for w in spec.get(key, []))
    anchors = any(ref.startswith('ring.') for c in spec.get('contacts', []) for ref in c['b'].split('|'))
    samples = proxies.sample(frames or frame_span(), soles=raised)
    if raised or anchors:
        import ring_corner
        samples['surfaces'] = ring_corner.sample()
    results = rules.evaluate(samples, spec)
    report = {'move': spec.get('move'), 'summary': rules.summary(results), 'results': results,
              'note': 'Passing checks physical consistency only; the move still needs visual review.'}
    if out_dir:
        os.makedirs(out_dir, exist_ok=True)
        with open(os.path.join(out_dir, 'validation.json'), 'w') as fh:
            json.dump(report, fh, indent=1)
        with open(os.path.join(out_dir, 'samples.json'), 'w') as fh:
            json.dump(samples, fh)
    return report


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--rules', required=True)
    p.add_argument('--out', required=True)
    o = p.parse_args(argv)
    path = o.rules if os.path.isabs(o.rules) else os.path.join(HERE, o.rules)
    rep = run(json.load(open(path)), o.out)
    print('\n'.join(report_lines(rep)))
    sys.exit(0 if rep['summary']['pass'] else 1)
