"""The rules engine on synthetic samples: no Blender needed, so CI runs it on every pull request.

Every rule has a broken case that must fail and a legitimate case that must pass. The Blender fixtures
(fixtures.py) prove the same rules on real rendered bodies; these keep the maths from regressing.

    python3 -m unittest discover -s tools/blender/tests -p 'test_*.py'
"""

from __future__ import annotations

import copy
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import rules  # noqa: E402

FPS = 30
R = {'head': 0.12, 'torso_upper': 0.18, 'torso_lower': 0.16, 'hand_r': 0.05, 'foot_l': 0.06, 'foot_r': 0.06}


def man(x: float, z: float = 0.0, lie: bool = False) -> dict:
    """A crude man at x: standing, or lying on his back along x with his head towards -x."""
    if lie:
        y = z + 0.18
        segs = {'head': ((x - 0.9, 0, y - 0.06), (x - 0.8, 0, y - 0.06)), 'torso_upper': ((x - 0.6, 0, y), (x - 0.3, 0, y)),
                'torso_lower': ((x - 0.3, 0, y - 0.02), (x, 0, y - 0.02)), 'hand_r': ((x - 0.3, 0.3, y - 0.13), (x - 0.25, 0.3, y - 0.13)),
                'foot_l': ((x + 0.8, -0.1, y - 0.12), (x + 0.9, -0.1, y - 0.12)), 'foot_r': ((x + 0.8, 0.1, y - 0.12), (x + 0.9, 0.1, y - 0.12))}
    else:
        segs = {'head': ((x, 0, z + 1.62), (x, 0, z + 1.72)), 'torso_upper': ((x, 0, z + 1.2), (x, 0, z + 1.45)),
                'torso_lower': ((x, 0, z + 0.95), (x, 0, z + 1.2)), 'hand_r': ((x + 0.3, 0, z + 1.0), (x + 0.35, 0, z + 1.0)),
                'foot_l': ((x, -0.1, z + 0.06), (x + 0.1, -0.1, z + 0.06)), 'foot_r': ((x, 0.1, z + 0.06), (x + 0.1, 0.1, z + 0.06))}
    proxies = {n: {'a': list(a), 'b': list(b), 'px': [0.0, 0.0]} for n, (a, b) in segs.items()}
    lowest = min(min(p['a'][2], p['b'][2]) - R[n] for n, p in proxies.items())
    return {'lowest': lowest, 'lowest_px': [0.0, 0.0], 'proxies': proxies}


def move(fr: dict, actor: str, part: str, dx: float = 0.0, dy: float = 0.0, dz: float = 0.0) -> None:
    p = fr['actors'][actor]['proxies'][part]
    for end in ('a', 'b'):
        p[end] = [p[end][0] + dx, p[end][1] + dy, p[end][2] + dz]
    act = fr['actors'][actor]
    act['lowest'] = min(min(q['a'][2], q['b'][2]) - R[n] for n, q in act['proxies'].items())


def samples(n: int, build) -> dict:
    """build(f) -> {'A': man(...), 'B': man(...)} for frame f."""
    return {'fps': FPS, 'res': [380, 260], 'radii': {'A': R, 'B': R},
            'frames': [{'f': f, 'actors': build(f)} for f in range(n)]}


def apart(_f: int) -> dict:
    return {'A': man(-1.0), 'B': man(1.0)}


def errors(s: dict, spec: dict, rule: str, severity: str = 'error') -> list:
    return [r for r in rules.evaluate(s, spec) if r['rule'] == rule and r['severity'] == severity]


class CapsuleMaths(unittest.TestCase):
    def test_parallel_segments(self):
        self.assertAlmostEqual(rules.seg_seg_dist((0, 0, 0), (1, 0, 0), (0, 1, 0), (1, 1, 0)), 1.0)

    def test_crossing_segments(self):
        self.assertAlmostEqual(rules.seg_seg_dist((-1, 0, 0), (1, 0, 0), (0, -1, 0.5), (0, 1, 0.5)), 0.5)

    def test_end_to_end(self):
        self.assertAlmostEqual(rules.seg_seg_dist((0, 0, 0), (1, 0, 0), (2, 0, 0), (3, 0, 0)), 1.0)

    def test_point_segments(self):
        self.assertAlmostEqual(rules.seg_seg_dist((0, 0, 0), (0, 0, 0), (0, 3, 4), (0, 3, 4)), 5.0)

    def test_gap_is_negative_when_overlapping(self):
        s = samples(1, lambda f: {'A': man(0.0), 'B': man(0.2)})
        self.assertLess(rules.capsule_gap(s['radii'], 'A', 'torso_upper', 'B', 'torso_upper', s['frames'][0]), 0)


class Mat(unittest.TestCase):
    def test_sinking(self):
        self.assertTrue(errors(samples(3, lambda f: {'A': man(-1, z=-0.1), 'B': man(1)}), {}, 'ground_penetration'))
        self.assertFalse(errors(samples(3, apart), {}, 'ground_penetration'))

    def test_floating_outside_airborne(self):
        s = samples(30, lambda f: {'A': man(-1, z=0.3 if f >= 10 else 0), 'B': man(1)})
        self.assertTrue(errors(s, {}, 'floating'))
        self.assertFalse(errors(s, {'airborne': [{'actor': 'A', 'from_ms': 300}]}, 'floating'))


class Feet(unittest.TestCase):
    def test_support(self):
        def hop(f):
            m = {'A': man(-1), 'B': man(1)}
            if f == 2:
                m['A'] = man(-1, z=0.2)
            return m
        spec = {'airborne': [{'actor': 'A'}], 'support': [{'actor': 'A', 'min_feet': 1}]}
        self.assertTrue(errors(samples(4, hop), spec, 'support'))
        self.assertFalse(errors(samples(4, apart), spec, 'support'))

    def test_planted_foot_slides(self):
        s = samples(5, apart)
        for fr in s['frames']:
            move(fr, 'A', 'foot_l', dx=0.03 * fr['f'])
        self.assertTrue(errors(s, {'planted': [{'actor': 'A', 'foot': 'foot_l'}]}, 'planted_foot'))

    def test_planted_foot_lifts_while_other_foot_holds_support(self):
        """Astra's case: the planted foot rises straight up while the other foot keeps support satisfied."""
        s = samples(5, apart)
        for fr in s['frames']:
            move(fr, 'A', 'foot_l', dz=0.04 * fr['f'])
        spec = {'support': [{'actor': 'A', 'min_feet': 1}], 'planted': [{'actor': 'A', 'foot': 'foot_l'}]}
        self.assertFalse(errors(s, spec, 'support'))
        self.assertTrue(errors(s, spec, 'planted_foot'))

    def test_planted_foot_still(self):
        self.assertFalse(errors(samples(5, apart), {'planted': [{'actor': 'A', 'foot': 'foot_l'}]}, 'planted_foot'))


def hand_on_chest(press: float):
    """A's right hand on B's chest; `press` > 0 pushes it in that far past the surface."""
    def build(_f):
        a, b = man(-0.5), man(0.0)
        hand_x = 0.0 - R['torso_upper'] - R['hand_r'] + press
        for end in ('a', 'b'):
            a['proxies']['hand_r'][end] = [hand_x, 0, 1.3]
        return {'A': a, 'B': b}
    return build


class Contacts(unittest.TestCase):
    SPEC = {'contacts': [{'id': 'grip', 'a': 'A.hand_r', 'b': 'B.torso_upper'}]}

    def test_lost_grip(self):
        self.assertTrue(errors(samples(3, apart), self.SPEC, 'contact'))

    def test_hand_on_chest(self):
        s = samples(3, hand_on_chest(0.02))
        self.assertFalse(errors(s, self.SPEC, 'contact'))
        self.assertFalse(errors(s, self.SPEC, 'contact_depth'))
        self.assertFalse(errors(s, self.SPEC, 'body_penetration'))

    def test_hand_inside_chest(self):
        """A contact exempts the pair from penetration only within its depth limit."""
        self.assertTrue(errors(samples(3, hand_on_chest(0.2)), self.SPEC, 'contact_depth'))


def clinch(_f: int) -> dict:
    """Chests pressed 8 cm together on every frame; A's hand is kept out of it."""
    s = {'fps': FPS, 'frames': [{'f': 0, 'actors': {'A': man(-0.28), 'B': man(0.0)}}]}
    move(s['frames'][0], 'A', 'hand_r', dx=-0.6)
    return s['frames'][0]['actors']


class Overlaps(unittest.TestCase):
    def test_bodies_through_each_other(self):
        self.assertTrue(errors(samples(3, lambda f: {'A': man(-0.1), 'B': man(0.0)}), {}, 'body_penetration'))

    def test_allowed_overlap_inside_window(self):
        spec = {'allowed_overlap': [{'a': 'A.torso_upper', 'b': 'B.torso_upper', 'to_ms': 2000, 'max_depth': 0.1},
                                    {'a': 'A.torso_lower', 'b': 'B.torso_lower', 'to_ms': 2000, 'max_depth': 0.1},
                                    {'a': 'A.torso_upper', 'b': 'B.torso_lower', 'to_ms': 2000, 'max_depth': 0.1},
                                    {'a': 'A.torso_lower', 'b': 'B.torso_upper', 'to_ms': 2000, 'max_depth': 0.1}]}
        self.assertFalse(errors(samples(10, clinch), spec, 'body_penetration'))

    def test_allowed_overlap_expires(self):
        """An exemption is time-bounded: after its window the same overlap is an error."""
        spec = {'allowed_overlap': [{'a': 'A.torso_upper', 'b': 'B.torso_upper', 'to_ms': 100, 'max_depth': 0.1},
                                    {'a': 'A.torso_lower', 'b': 'B.torso_lower', 'to_ms': 100, 'max_depth': 0.1},
                                    {'a': 'A.torso_upper', 'b': 'B.torso_lower', 'to_ms': 100, 'max_depth': 0.1},
                                    {'a': 'A.torso_lower', 'b': 'B.torso_upper', 'to_ms': 100, 'max_depth': 0.1}]}
        hits = errors(samples(10, clinch), spec, 'body_penetration')
        self.assertTrue(hits)
        self.assertNotIn(0, hits[0]['frames'])

    def test_allowed_overlap_depth_limit(self):
        spec = {'allowed_overlap': [{'a': 'A.torso_upper', 'b': 'B.torso_upper', 'max_depth': 0.1}]}
        self.assertTrue(errors(samples(3, lambda f: {'A': man(-0.05), 'B': man(0.0)}), spec, 'body_penetration'))


class CappedOverlaps(unittest.TestCase):
    """cap_overlaps.py (#246): the approved clinch passes; pressing deeper, or outside lock-up, still fails."""

    def capped(self) -> dict:
        import cap_overlaps
        spec = {'lockup': {'from_ms': 0, 'to_ms': 2000}}
        return cap_overlaps.cap(samples(10, clinch), spec, 0.02)

    def test_approved_clinch_passes(self):
        self.assertFalse(errors(samples(10, clinch), self.capped(), 'body_penetration'))

    def test_deeper_than_approved_fails(self):
        deeper = samples(10, lambda f: {'A': man(-0.18), 'B': man(0.0)})
        self.assertTrue(errors(deeper, self.capped(), 'body_penetration'))

    def test_outside_lockup_fails(self):
        spec = self.capped()
        spec['allowed_overlap'] = [{**o, 'to_ms': 100} for o in spec['allowed_overlap']]
        self.assertTrue(errors(samples(10, clinch), spec, 'body_penetration'))


def landing(first: str | None):
    """B falls from 1 m to lying flat by frame 10; `first` (if any) dips 0.15 m lower so it touches first."""
    def build(f):
        b = man(0.0, z=max(0.0, 1.0 - f * 0.1), lie=True)
        if first and f < 12:
            for end in ('a', 'b'):
                b['proxies'][first][end][2] -= 0.15
            b['lowest'] = min(min(q['a'][2], q['b'][2]) - R[n] for n, q in b['proxies'].items())
        return {'A': man(-3.0), 'B': b}
    return build


class FirstImpact(unittest.TestCase):
    SPEC = {'airborne': [{'actor': 'B'}], 'first_impact': {'actor': 'B', 'expected': ['torso_upper'], 'forbidden': ['head']}}

    def test_upper_back_first(self):
        self.assertFalse(errors(samples(15, landing('torso_upper')), self.SPEC, 'first_impact'))

    def test_head_first(self):
        self.assertTrue(errors(samples(15, landing('head')), self.SPEC, 'first_impact'))

    def test_wrong_part_first_is_an_error_when_required(self):
        self.assertTrue(errors(samples(15, landing('torso_lower')), self.SPEC, 'first_impact'))

    def test_wrong_part_first_is_a_warning_when_optional(self):
        spec = copy.deepcopy(self.SPEC)
        spec['first_impact']['required'] = False
        s = samples(15, landing('torso_lower'))
        self.assertFalse(errors(s, spec, 'first_impact'))
        self.assertTrue(errors(s, spec, 'first_impact', 'warning'))

    def test_never_lands(self):
        s = samples(15, lambda f: {'A': man(-3.0), 'B': man(0.0, z=1.0, lie=True)})
        self.assertTrue(errors(s, self.SPEC, 'first_impact'))


class Artistic(unittest.TestCase):
    def test_pop_is_a_warning(self):
        s = samples(6, apart)
        move(s['frames'][3], 'A', 'hand_r', dz=0.5)
        self.assertTrue(errors(s, {}, 'pop', 'warning'))
        self.assertFalse(errors(s, {}, 'pop'))
        self.assertFalse(errors(samples(6, apart), {}, 'pop', 'warning'))

    def test_summary_passes_only_without_errors(self):
        self.assertTrue(rules.summary(rules.evaluate(samples(3, apart), {}))['pass'])
        self.assertFalse(rules.summary(rules.evaluate(samples(3, lambda f: {'A': man(-1, z=-0.2), 'B': man(1)}), {}))['pass'])


class Corner(unittest.TestCase):
    def setUp(self):
        self.data = samples(2, lambda f: {'A': man(0, 1.35), 'B': man(3)})
        self.data['surfaces'] = {'pad': {'min': [-.28, -.3, 1.15], 'max': [.28, .3, 1.35]},
                                 'near': {'point': [.3, -.45, 1.325], 'radius': .025}}
        self.spec = {'support': [{'actor': 'A', 'surface': 'pad', 'min_feet': 2}],
                     'planted': [{'actor': 'A', 'surface': 'pad', 'foot': 'foot_l'}]}

    def errors(self):
        return {r['rule'] for r in rules.evaluate(self.data, self.spec) if r['severity'] == 'error'}

    def test_stance_and_slide(self):
        self.assertFalse(self.errors())
        move(self.data['frames'][1], 'A', 'foot_l', dx=.08)
        self.assertEqual(self.errors(), {'planted_foot'})

    def test_unsupported_from_start(self):
        for delta in [dict(dy=-.5), dict(dz=.1), dict(dz=-.1)]:
            for fr in self.data['frames']:
                move(fr, 'A', 'foot_l', **delta)
            self.assertTrue({'support', 'planted_foot'} <= self.errors())
            for fr in self.data['frames']:
                move(fr, 'A', 'foot_l', **{k: -v for k, v in delta.items()})

    def test_scope(self):
        for windows in self.spec.values():
            windows[0]['to_ms'] = 0
        result = rules.evaluate(self.data, self.spec)
        self.assertEqual([(r['rule'], r['frames']) for r in result], [('floating', [1])])
        self.assertEqual(rules.evaluate(self.data, {})[0]['frames'], [0, 1])

    def test_anchor(self):
        self.spec['contacts'] = [{'id': 'steady', 'a': 'A.hand_r', 'b': 'ring.near'}]
        self.assertEqual(self.errors(), {'contact'})
        for fr in self.data['frames']:
            move(fr, 'A', 'hand_r', dy=-.45, dz=-.95)
        self.assertFalse(self.errors())

    def test_missing_geometry(self):
        del self.data['surfaces']
        self.assertEqual(self.errors(), {'surface'})


if __name__ == '__main__':
    unittest.main()
