"""Judges a sampled move (from proxies.sample) against its rules file. Plain Python: no Blender needed.

Each result is {rule, id, severity, frames, detail, points}. Severity "error" is a hard physical fault
(floating, sinking, lost grip, bodies through each other, sliding feet, head-first landing); "warning" is an
artistic concern (a hang at the top, a sudden pop). A move passes when it has no errors. Passing does not mean
it looks good: visual review is still required.
"""

from __future__ import annotations

import math
from typing import TypedDict

Vec = tuple[float, float, float]

DEFAULT_TOLERANCES = {
    'ground_penetration': 0.03,  # mesh below the mat
    'float': 0.04,  # lowest point above the mat when he should be on it
    'foot_contact': 0.05,  # a foot proxy this close to the mat counts as on it
    'contact_gap': 0.06,  # declared contacts may open this much
    'body_error': 0.06,  # capsules overlapping this deep: bodies pass through each other
    'body_warning': 0.03,
    'foot_slide': 0.04,
    'contact_depth': 0.10,  # a contact may press in this far (a hand on a chest), not disappear inside it
    'overlap_depth': 0.10,  # default limit for a declared allowed_overlap
    'hold_degrees': 4.0,  # torso turning less than this per frame counts as hanging
    'pop': 0.18,  # metres per frame squared on any proxy end
}


class Result(TypedDict):
    rule: str
    id: str
    severity: str
    frames: list[int]
    detail: str
    points: dict[str, list[list[float]]]


def _sub(a: Vec, b: Vec) -> Vec:
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def _dot(a: Vec, b: Vec) -> float:
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def seg_seg_dist(p1: Vec, q1: Vec, p2: Vec, q2: Vec) -> float:
    """Shortest distance between segments p1q1 and p2q2."""
    d1, d2, r = _sub(q1, p1), _sub(q2, p2), _sub(p1, p2)
    a, e, f = _dot(d1, d1), _dot(d2, d2), _dot(d2, r)
    if a <= 1e-12 and e <= 1e-12:
        s = t = 0.0
    elif a <= 1e-12:
        s, t = 0.0, min(max(f / e, 0.0), 1.0)
    else:
        c = _dot(d1, r)
        if e <= 1e-12:
            t, s = 0.0, min(max(-c / a, 0.0), 1.0)
        else:
            b = _dot(d1, d2)
            den = a * e - b * b
            s = min(max((b * f - c * e) / den, 0.0), 1.0) if den > 1e-12 else 0.0
            t = (b * s + f) / e
            if t < 0:
                t, s = 0.0, min(max(-c / a, 0.0), 1.0)
            elif t > 1:
                t, s = 1.0, min(max((b - c) / a, 0.0), 1.0)
    c1 = (p1[0] + d1[0] * s, p1[1] + d1[1] * s, p1[2] + d1[2] * s)
    c2 = (p2[0] + d2[0] * t, p2[1] + d2[1] * t, p2[2] + d2[2] * t)
    return math.dist(c1, c2)


def capsule_gap(r: dict, actor_a: str, prox_a: str, actor_b: str, prox_b: str, frame: dict) -> float:
    """Surface gap between two proxies (negative = overlapping that deep)."""
    pa, pb = frame['actors'][actor_a]['proxies'][prox_a], frame['actors'][actor_b]['proxies'][prox_b]
    d = seg_seg_dist(tuple(pa['a']), tuple(pa['b']), tuple(pb['a']), tuple(pb['b']))
    return d - r[actor_a][prox_a] - r[actor_b][prox_b]


def _ms(frame: dict, fps: int) -> float:
    return frame['f'] * 1000.0 / fps


def _in(window: dict, ms: float) -> bool:
    return window.get('from_ms', 0) <= ms <= window.get('to_ms', math.inf)


def _proxy_low(frame: dict, radii: dict, actor: str, name: str) -> float:
    p = frame['actors'][actor]['proxies'][name]
    return min(p['a'][2], p['b'][2]) - radii[actor][name]


def _pad_error(proxy: dict, radius: float, pad: dict, tol: dict) -> float:
    """Positive beyond the footprint or outside the permitted vertical contact range."""
    low, high = pad['min'], pad['max']
    if 'sole' in proxy:
        x, y, z = proxy['sole']
    else:  # capsule-only samples
        x, y, z = min((proxy['a'], proxy['b']), key=lambda p: p[2])
        z -= radius
    return max(low[0] - x, x - high[0], low[1] - y, y - high[1],
               high[2] - z - tol['ground_penetration'], z - high[2] - min(tol['float'], tol['foot_contact']))


def _parts(ref: str) -> list[tuple[str, str]]:
    """'A.forearm_l|A.hand_l' -> [('A', 'forearm_l'), ('A', 'hand_l')]."""
    return [tuple(x.split('.', 1)) for x in ref.split('|')]  # type: ignore[misc]


def _result(rule: str, rid: str, severity: str, frames: list[int], detail: str,
            points: dict[str, list[list[float]]] | None = None) -> Result:
    return {'rule': rule, 'id': rid, 'severity': severity, 'frames': frames, 'detail': detail, 'points': points or {}}


def evaluate(samples: dict, spec: dict) -> list[Result]:
    tol = {**DEFAULT_TOLERANCES, **spec.get('tolerances', {})}
    fps, frames, radii = samples['fps'], samples['frames'], samples['radii']
    ground = spec.get('ground', 0.0)
    actors = list(frames[0]['actors'])
    out: list[Result] = []

    def add(rule: str, rid: str, severity: str, hits: dict[int, list[float]], detail: str) -> None:
        if hits:
            out.append(_result(rule, rid, severity, sorted(hits), detail, {str(f): [p] for f, p in hits.items()}))

    surfaces = samples.get('surfaces', {})
    raised = [w for key in ('support', 'planted') for w in spec.get(key, []) if 'surface' in w]

    required = {(w['surface'], 'max') for w in raised}
    for c in spec.get('contacts', []):
        for actor, name in _parts(c['b']):
            if actor == 'ring':
                required.add((name, 'point'))
    for name, field in sorted(required):
        if field not in surfaces.get(name, {}):
            out.append(_result('surface', name, 'error', [fr['f'] for fr in frames],
                               f'Missing or incompatible ring surface {name}. Check setup.ring and rules.'))
    if out:
        return out

    def support_error(fr, w, foot):
        a = w['actor']
        if 'surface' not in w:
            return _proxy_low(fr, radii, a, foot) - (ground + tol['foot_contact'])
        proxy = fr['actors'][a]['proxies'][foot]
        return _pad_error(proxy, radii[a][foot], surfaces[w['surface']], tol)

    def contact_gap(fr, sa, sp, da, dp):
        if da != 'ring':
            return capsule_gap(radii, sa, sp, da, dp, fr)
        anchor = surfaces[dp]
        p = fr['actors'][sa]['proxies'][sp]
        d = seg_seg_dist(p['a'], p['b'], anchor['point'], anchor['point'])
        return d - radii[sa][sp] - anchor['radius']

    # Mat: nothing sinks; nothing floats outside its declared airborne windows.
    for a in actors:
        sink, flt, deep, high = {}, {}, 0.0, 0.0
        air = [w for w in spec.get('airborne', []) if w['actor'] == a]
        for fr in frames:
            act = fr['actors'][a]
            if act['lowest'] < ground - tol['ground_penetration']:
                sink[fr['f']] = act['lowest_px']
                deep = max(deep, ground - act['lowest'])
            if act['lowest'] > ground + tol['float'] and not any(_in(w, _ms(fr, fps)) for w in air):
                if any(w['actor'] == a and _in(w, _ms(fr, fps)) and support_error(fr, w, foot) <= 0
                       for w in raised for foot in ([w['foot']] if 'foot' in w else ('foot_l', 'foot_r'))):
                    continue
                flt[fr['f']] = act['lowest_px']
                high = max(high, act['lowest'] - ground)
        add('ground_penetration', a, 'error', sink, f'{a} sinks into the mat, worst {deep * 100:.1f} cm')
        add('floating', a, 'error', flt, f'{a} is off the mat outside an airborne phase, worst {high * 100:.1f} cm')

    # Support: enough feet on the requested surface during declared windows.
    for w in spec.get('support', []):
        a, hits = w['actor'], {}
        for fr in frames:
            if not _in(w, _ms(fr, fps)):
                continue
            down = [s for s in ('l', 'r') if support_error(fr, w, f'foot_{s}') <= 0]
            if len(down) < w.get('min_feet', 1):
                hits[fr['f']] = fr['actors'][a]['proxies']['foot_l']['px']
        add('support', f"{a}:{w.get('from_ms', 0)}-{w.get('to_ms', 'end')}", 'error', hits,
            f"{a} needs {w.get('min_feet', 1)} foot on {w.get('surface', 'the mat')}")

    # Planted feet stay put: no sliding, no lifting, and that foot itself stays supported.
    for w in spec.get('planted', []):
        a, foot, hits, start, worst = w['actor'], w['foot'], {}, None, 0.0
        for fr in frames:
            if not _in(w, _ms(fr, fps)):
                continue
            p = fr['actors'][a]['proxies'][foot]['a']
            start = start or p
            moved = math.dist(p, start)
            lifted = support_error(fr, w, foot)
            if moved > w.get('max_slide', tol['foot_slide']) or lifted > 0:
                hits[fr['f']] = fr['actors'][a]['proxies'][foot]['px']
                worst = max(worst, moved, lifted)
        add('planted_foot', f'{a}.{foot}', 'error', hits, f'{a} {foot} moves or lifts while planted, worst {worst * 100:.1f} cm')

    # Declared contacts stay closed.
    active: list[tuple[set[tuple[str, str]], set[tuple[str, str]], dict]] = []
    for c in spec.get('contacts', []):
        src, dst, hits, worst = _parts(c['a']), _parts(c['b']), {}, 0.0
        deep_hits, deepest = {}, 0.0
        active.append((set(src), set(dst), c))
        for fr in frames:
            if not _in(c, _ms(fr, fps)):
                continue
            gaps = [contact_gap(fr, sa, sp, da, dp) for sa, sp in src for da, dp in dst]
            if min(gaps) > c.get('max_gap', tol['contact_gap']):
                hits[fr['f']] = fr['actors'][src[0][0]]['proxies'][src[0][1]]['px']
                worst = max(worst, min(gaps))
            if -min(gaps) > c.get('max_depth', tol['contact_depth']):
                deep_hits[fr['f']] = fr['actors'][src[0][0]]['proxies'][src[0][1]]['px']
                deepest = max(deepest, -min(gaps))
        add('contact', c['id'], 'error', hits, f"{c['a']} loses contact with {c['b']}, worst gap {worst * 100:.1f} cm")
        add('contact_depth', c['id'], 'error', deep_hits,
            f"{c['a']} sinks into {c['b']}, worst {deepest * 100:.1f} cm")

    # Bodies do not pass through each other (declared contact regions excepted while active).
    if len(actors) == 2:
        x, y = actors
        allowed = [(tuple(sorted((o['a'], o['b']))), o) for o in spec.get('allowed_overlap', [])]
        err, warn, pairs = {}, {}, {}
        for fr in frames:
            ms = _ms(fr, fps)
            for pa in fr['actors'][x]['proxies']:
                for pb in fr['actors'][y]['proxies']:
                    ka, kb = (x, pa), (y, pb)
                    gap = capsule_gap(radii, x, pa, y, pb, fr)
                    name = tuple(sorted((f'{x}.{pa}', f'{y}.{pb}')))
                    if any(n == name and _in(o, ms) and -gap <= o.get('max_depth', tol['overlap_depth'])
                           for n, o in allowed):
                        continue
                    if any(_in(c, ms) and ((ka in s and kb in d) or (kb in s and ka in d)) for s, d, c in active):
                        continue  # judged by contact_depth instead
                    px = fr['actors'][x]['proxies'][pa]['px']
                    if gap < -tol['body_error']:
                        err.setdefault(fr['f'], px)
                        key = f'{x}.{pa}~{y}.{pb}'
                        pairs[key] = max(pairs.get(key, 0.0), -gap)
                    elif gap < -tol['body_warning']:
                        warn.setdefault(fr['f'], px)
        top = ', '.join(f'{k} {v * 100:.0f} cm' for k, v in sorted(pairs.items(), key=lambda kv: -kv[1])[:4])
        add('body_penetration', f'{x}x{y}', 'error', err, f'bodies pass through each other: {top}')
        add('body_penetration', f'{x}x{y}', 'warning', {k: v for k, v in warn.items() if k not in err},
            'bodies overlap slightly')

    # First impact: the right part lands first.
    fi = spec.get('first_impact')
    if fi:
        a, landed = fi['actor'], False
        level = 'error' if fi.get('required', True) else 'warning'
        for fr in frames:
            if _ms(fr, fps) < fi.get('after_ms', 0):
                continue
            touching = [n for n in fr['actors'][a]['proxies'] if not n.startswith(('foot', 'calf'))
                        and _proxy_low(fr, radii, a, n) <= ground + tol['foot_contact']]
            if touching:
                landed = True
                bad = [n for n in touching if n in fi.get('forbidden', [])]
                good = [n for n in touching if n in fi.get('expected', [])]
                where = {fr['f']: fr['actors'][a]['proxies'][(bad or touching)[0]]['px']}
                if bad:
                    add('first_impact', a, 'error', where, f'{a} lands on {", ".join(bad)} first')
                elif not good:
                    add('first_impact', a, level, where,
                        f'{a} lands on {", ".join(touching)} first, expected {", ".join(fi["expected"])}')
                break
        if not landed:
            last = frames[-1]
            add('first_impact', a, level, {last['f']: [0.0, 0.0]}, f'{a} never lands after {fi.get("after_ms", 0)} ms')

    # No hang at the top: the torso keeps turning while inverted.
    ci = spec.get('continuous_inversion')
    if ci:
        a, hold, run, prev = ci['actor'], {}, [], None
        for fr in frames:
            if not _in(ci, _ms(fr, fps)):
                continue
            p = fr['actors'][a]['proxies']
            v = _sub(tuple(p['torso_upper']['b']), tuple(p['torso_lower']['a']))
            ang = math.degrees(math.atan2(v[0], v[2]))
            if prev is not None and v[2] < 0 and abs((ang - prev + 180) % 360 - 180) < tol['hold_degrees']:
                run.append(fr['f'])
            else:
                if len(run) > ci.get('max_hold_frames', 2):
                    hold.update({f: [0.0, 0.0] for f in run})
                run = []
            prev = ang
        if len(run) > ci.get('max_hold_frames', 2):
            hold.update({f: [0.0, 0.0] for f in run})
        add('continuous_inversion', a, 'warning', hold, f'{a} hangs upside down')

    # Pops: a sudden jump in any proxy end (impacts excepted).
    quiet = spec.get('allow_pops', [])
    for a in actors:
        hits, worst = {}, 0.0
        for i in range(1, len(frames) - 1):
            fr = frames[i]
            if any(_in(w, _ms(fr, fps)) for w in quiet if w.get('actor', a) == a):
                continue
            for n, p in fr['actors'][a]['proxies'].items():
                before, after = frames[i - 1]['actors'][a]['proxies'][n]['a'], frames[i + 1]['actors'][a]['proxies'][n]['a']
                acc = math.dist([2 * x for x in p['a']], [b + c for b, c in zip(before, after)])
                if acc > tol['pop']:
                    hits.setdefault(fr['f'], p['px'])
                    worst = max(worst, acc)
        add('pop', a, 'warning', hits, f'{a} jumps suddenly, worst {worst * 100:.0f} cm/frame2')

    return out


def summary(results: list[Result]) -> dict:
    errors = [r for r in results if r['severity'] == 'error']
    return {'pass': not errors, 'errors': len(errors), 'warnings': len(results) - len(errors)}
