"""Cap grapple overlaps at what a move does today, so they cannot get worse (owner decision, #246).

While the men are locked up, arms and torsos may overlap a little: the proxies are capsules, the bodies are not.
This reads a render's samples.json, measures each body-part pair's deepest overlap inside the lock-up window
(the union of the move's contact windows), and writes it into the rules file as `allowed_overlap` entries
capped at that depth plus a margin. Contacts that sink deeper than the default get the same treatment as
`max_depth`. Outside the window every rule still applies at its default.

    uv run tools/blender/cap_overlaps.py OUT_DIR moves/body_slam.rules.json [--margin 0.02]

Run it once per move after a visual check; rerun only when the owner accepts a new pose.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from rules import DEFAULT_TOLERANCES as TOLERANCES, _in, _ms, _parts, capsule_gap  # noqa: E402

WHY = 'locked-up grapple overlap, capped at the approved pose (owner, #246)'


def lockup_window(spec: dict) -> dict:
    """The rules' own `lockup` (reach-in to release, from the sheet), else the union of the contact windows."""
    if 'lockup' in spec:
        return {'from_ms': spec['lockup']['from_ms'], 'to_ms': spec['lockup']['to_ms']}
    cs = spec.get('contacts', [])
    return {'from_ms': min(c['from_ms'] for c in cs), 'to_ms': max(c['to_ms'] for c in cs)}


def cap(samples: dict, spec: dict, margin: float) -> dict:
    radii, fps = samples['radii'], samples['fps']
    win = lockup_window(spec)
    frames = [f for f in samples['frames'] if _in(win, _ms(f, fps))]
    x, y = 'A', 'B'
    pairs: dict[tuple[str, str], float] = {}
    for fr in frames:
        for pa in fr['actors'][x]['proxies']:
            for pb in fr['actors'][y]['proxies']:
                depth = -capsule_gap(radii, x, pa, y, pb, fr)
                if depth > TOLERANCES['body_error']:
                    key = (f'{x}.{pa}', f'{y}.{pb}')
                    pairs[key] = max(pairs.get(key, 0.0), depth)
    kept = [o for o in spec.get('allowed_overlap', []) if o.get('why') != WHY]
    for (a, b), d in sorted(pairs.items()):
        kept.append({'a': a, 'b': b, **win, 'max_depth': round(d + margin, 2), 'why': WHY})
    spec['allowed_overlap'] = kept
    for c in spec.get('contacts', []):
        worst = 0.0
        for fr in frames:
            if not _in(c, _ms(fr, fps)):
                continue
            gaps = [capsule_gap(radii, sa, pa, sb, pb, fr) for sa, pa in _parts(c['a']) for sb, pb in _parts(c['b'])]
            worst = max(worst, -min(gaps))
        if worst > TOLERANCES['contact_depth']:
            c['max_depth'] = round(worst + margin, 2)
    return spec


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument('out')
    p.add_argument('rules')
    p.add_argument('--margin', type=float, default=0.02)
    o = p.parse_args()
    samples = json.loads((Path(o.out) / 'samples.json').read_text())
    path = Path(o.rules)
    spec = cap(samples, json.loads(path.read_text()), o.margin)
    path.write_text(json.dumps(spec, indent=2) + '\n')
    n = sum(1 for x in spec['allowed_overlap'] if x.get('why') == WHY)
    print(f'{path.name}: {n} capped overlaps, window {lockup_window(spec)}')


if __name__ == '__main__':
    main()
