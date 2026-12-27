"""What every family builder shares: sheet timing, table interpolation, impact pulses and writing the move spec."""

import json
import math
import os

import posing
from posing import aim, bone_world


def out_frame(timing, f):
    """Sheet frame -> output frame, through the sheet's timing map [[sheet, out], ...]."""
    for (a, x), (b, y) in zip(timing, timing[1:]):
        if a <= f <= b:
            return round(x + (y - x) * (f - a) / (b - a))
    return round(timing[-1][1])


def pulse(f, peak, width):
    return max(0.0, 1 - abs(f - peak) / width)


def lerp_table(rows, f):
    for a, b in zip(rows, rows[1:]):
        if a[0] <= f <= b[0]:
            t = (f - a[0]) / (b[0] - a[0])
            return [x + (y - x) * t for x, y in zip(a[1:], b[1:])]
    return list(rows[-1][1:]) if f > rows[-1][0] else list(rows[0][1:])


def record(fn, *args):
    """Run a posing function and return the steps it took."""
    posing.RECORD = []
    try:
        fn(*args)
        return [op for _, op in posing.RECORD]
    finally:
        posing.RECORD = None


def write_spec(here, sheet, family, setup, keys):
    path = os.path.join(os.environ.get('MOVESPEC_OUT') or os.path.join(here, 'moves'), sheet['move'] + '.json')
    spec = {'move': sheet['move'], 'family': family, 'sheet': sheet['sheet'], 'rules': sheet.get('rules'),
            'actions': sheet['actions'], 'setup': setup, 'keys': keys}
    if sheet.get('channels'):
        from families.channels import compile_channels
        import movespec
        compile_channels(spec, sheet['channels'])
        movespec.build(spec)
    with open(path, 'w') as fh:
        json.dump(spec, fh, indent=1)
    print('RECORDED', len(keys), 'keys to', path)


def frame_vec(ob, v):
    """A world direction as (fwd, up, left) in the man's own frame."""
    return {k: v.dot(posing.axis(ob, k)) for k in ('fwd', 'up', 'left')}


def two_bone(ob, upper, lower, end, target, pole):
    """Point bones `upper` and `lower` so the head of `end` lands on world point `target`, bending towards world
    direction `pole` (an elbow or a knee)."""
    s0 = bone_world(ob, upper)
    a = (bone_world(ob, lower) - s0).length
    b = (bone_world(ob, end) - bone_world(ob, lower)).length
    to = target - s0
    d = max(0.05, min(to.length, (a + b) * 0.999))
    dn = to.normalized()
    alpha = math.acos(max(-1.0, min(1.0, (a * a + d * d - b * b) / (2 * a * d))))
    p = pole - dn * pole.dot(dn)
    p = p.normalized() if p.length > 1e-6 else posing.axis(ob, 'up') * -1
    first = dn * math.cos(alpha) + p * math.sin(alpha)
    aim(ob, upper, **frame_vec(ob, first))
    joint = s0 + first * a
    aim(ob, lower, **frame_vec(ob, (s0 + dn * d - joint).normalized()))
