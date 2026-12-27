"""What every family builder shares: sheet timing, table interpolation, impact pulses and writing the move spec."""

import json
import os

import posing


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
    path = os.path.join(here, 'moves', sheet['move'] + '.json')
    spec = {'move': sheet['move'], 'family': family, 'sheet': sheet['sheet'], 'rules': sheet.get('rules'),
            'actions': sheet['actions'], 'setup': setup, 'keys': keys}
    with open(path, 'w') as fh:
        json.dump(spec, fh, indent=1)
    print('RECORDED', len(keys), 'keys to', path)
