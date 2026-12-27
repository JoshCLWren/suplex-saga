"""pair_geometry on a synthetic move: no Blender needed, so CI runs it (#273)."""

from __future__ import annotations

import copy
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import pair_geometry as pg  # noqa: E402


def man(cx: float, crown: float, tilt: float = 0, left: int = 0) -> dict:
    return {'head': {'centre': [cx, crown + 7], 'top': [cx, crown + 4], 'tilt': tilt, 'left': left},
            'points': {'head': [cx, crown + 10]}, 'mat': [cx, 200.0]}


def move() -> tuple[dict, list[dict[str, list[float]]]]:
    """Two men 100 px tall (mat at y = 200, crown at 100) standing side by side, eight keys 100 ms apart."""
    keys = {'keys': [{'ms': 100 * k, 'men': {'A': man(150, 100), 'B': man(190, 100, -30, 1)}} for k in range(8)]}
    boxes = [{'A': [130.0, 100.0, 170.0, 200.0], 'B': [170.0, 100.0, 210.0, 200.0]} for _ in range(8)]
    return keys, boxes


class Fit(unittest.TestCase):
    def test_standing_man_is_game_size_on_the_mat(self):
        keys, boxes = move()
        t = pg.transforms(keys, boxes)[0]
        self.assertEqual(t['small'], 1.0)
        self.assertEqual(pg.cell([150, 200], t)[1], pg.FLOOR)  # his feet on the mat line
        self.assertEqual(pg.FLOOR - pg.cell([150, 100], t)[1], pg.STANDING)  # crown to mat

    def test_only_a_picture_too_wide_is_drawn_smaller(self):
        keys, boxes = move()
        boxes[6] = {'A': [0.0, 180.0, 150.0, 200.0], 'B': [150.0, 180.0, 300.0, 200.0]}  # lying end to end
        ts = pg.transforms(keys, boxes)
        self.assertGreater(ts[6]['small'], 1.0)
        self.assertEqual([t['small'] for i, t in enumerate(ts) if i != 6], [1.0] * 7)
        left, right = pg.cell([0, 0], ts[6])[0], pg.cell([300, 0], ts[6])[0]
        self.assertGreaterEqual(left, pg.MARGIN - 1)
        self.assertLessEqual(right, pg.CELL_W - pg.MARGIN + 1)
        # scaled back up by `small`, a man is the same size as in the other pictures
        self.assertAlmostEqual(ts[6]['s'] * ts[6]['small'], ts[0]['s'])

    def test_a_high_throw_keeps_the_mat_and_fits_on_top(self):
        keys, boxes = move()
        boxes[4] = {'A': [130.0, 100.0, 170.0, 200.0], 'B': [150.0, -100.0, 200.0, 90.0]}  # held high
        t = pg.transforms(keys, boxes)[4]
        self.assertGreater(t['small'], 1.0)
        self.assertEqual(pg.cell([150, 200], t)[1], pg.FLOOR)
        self.assertGreaterEqual(pg.cell([150, -100], t)[1], pg.MARGIN - 1)


class Entries(unittest.TestCase):
    def test_heads_times_and_sizes(self):
        keys, boxes = move()
        d = pg.pair_data(keys, boxes, end=-0.8)
        self.assertEqual(d['standing'], pg.STANDING)
        self.assertEqual(d['small'], [1.0] * 8)
        self.assertEqual(d['headsA'][0], [0])
        self.assertEqual(d['headsB'][0], [-30, 1])
        self.assertEqual(d['at'], [pg.LEAD_MS + 100 * k for k in range(8)])
        self.assertEqual(sorted(d['pairs']), ['average_average'])
        f = d['pairs']['average_average'][0]
        self.assertEqual(f['b'], [0, 0])
        self.assertEqual(f['floor'], pg.FLOOR)
        self.assertLess(f['headA'][0], f['headB'][0])  # A on the left, as rendered
        self.assertEqual(d['planted'][0], pg.cell([150, 200], pg.transforms(keys, boxes)[0])[0])

    def test_head_centre_is_in_the_skull_not_at_the_bone(self):
        c = pg.head_centre(man(150, 100))
        self.assertEqual(c[0], 150)
        self.assertAlmostEqual(c[1], 110 - pg.HEAD_K * 6)  # base at 110, tip 6 px up

    def test_tilt_is_kept_in_one_turn(self):
        self.assertEqual(pg.head_entry({'tilt': 190.4, 'left': 0}), [-170])
        self.assertEqual(pg.head_entry({'tilt': -180, 'left': 1}), [-180, 1])
        self.assertEqual(pg.head_entry({'tilt': 162.1, 'left': 1}), [162, 1])

    def test_times_must_increase(self):
        keys, boxes = move()
        bad = copy.deepcopy(keys)
        bad['keys'][5]['ms'] = bad['keys'][4]['ms']
        with self.assertRaises(ValueError):
            pg.pair_data(bad, boxes, end=-0.8)

    def test_eight_pictures(self):
        keys, boxes = move()
        keys['keys'].pop()
        with self.assertRaises(ValueError):
            pg.pair_data(keys, boxes[:7], end=-0.8)


if __name__ == '__main__':
    unittest.main()
