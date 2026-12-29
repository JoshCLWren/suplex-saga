import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { clippingWarnings, describeOverlap, segmentDistance, type Capsule } from '../src/data/moveFile/clipping';
import { readRadii } from '../tools/moves/clipRadii';
import { bodyCapsules } from '../src/scenes/three/fromFile/capsules';
import { intervals, scanMove } from '../tools/moves/clipDiagnostics';
import { referenceSkeleton } from '../tools/moves/referenceRig';

test('axis distance covers crossings, disjoint parallel segments, end caps and spheres', () => {
  expect(segmentDistance([-1, 0, 0], [1, 0, 0], [0, -1, 0.3], [0, 1, 0.3])).toBeCloseTo(0.3);
  expect(segmentDistance([0, 0, 0], [1, 0, 0], [0.75, 1, 0], [1.5, 1, 0])).toBe(1);
  expect(segmentDistance([0, 0, 0], [1, 0, 0], [2, 1, 0], [2, 2, 0])).toBeCloseTo(Math.sqrt(2));
  expect(segmentDistance([0, 0, 0], [0, 0, 0], [1, 2, 2], [1, 2, 2])).toBe(3);
  expect(segmentDistance([0, 1, 0], [0, 1, 0], [-1, 0, 0], [1, 0, 0])).toBe(1);
});
test('a negative or non-finite clipping tolerance is refused instead of hiding overlaps', () => {
  expect(() => clippingWarnings('lift', [], -0.01)).toThrow(/Invalid clipping tolerance/);
  expect(() => clippingWarnings('lift', [], NaN)).toThrow(/Invalid clipping tolerance/);
  expect(clippingWarnings('lift', [], 0)).toEqual([]);
});
test('words identify both men, named key and measured depth; touch is not clipping', () => {
  const head: Capsule = { who: 'defender', part: 'head', start: [0, 0.13, 0], end: [0, 0.13, 0], radius: 0.1 };
  const chest: Capsule = { who: 'attacker', part: 'chest', start: [-0.15, 0, 0], end: [0.15, 0, 0], radius: 0.15 };
  const rows = clippingWarnings('apex', [chest, head]);
  expect(rows).toHaveLength(1);
  expect(rows[0].depthMetres).toBeCloseTo(0.12);
  expect(describeOverlap(rows[0])).toBe("at apex, defender's head is 12 cm inside attacker's chest");
  expect(clippingWarnings('apex', [head, { ...chest, radius: 0.03 }])).toEqual([]);
  expect(clippingWarnings('apex', [head, { ...chest, radius: 0.05 }])).toEqual([]);
  expect(clippingWarnings('apex', [head, { ...chest, radius: 0.051 }])).toHaveLength(1);
});
test('joint seams are ignored only within one wrestler; other self overlaps remain visible', () => {
  const upper: Capsule = { who: 'attacker', part: 'left_upper_arm', start: [0, 0, 0], end: [0, 1, 0], radius: 0.06 };
  const lower: Capsule = { ...upper, part: 'left_forearm' };
  expect(clippingWarnings('fold', [upper, lower])).toEqual([]);
  expect(clippingWarnings('fold', [upper, { ...lower, who: 'defender' }])).toHaveLength(1);
  expect(clippingWarnings('fold', [upper, { ...lower, part: 'head' }])).toHaveLength(1);
});
test('the model-free solver samples all outcomes, honours authored size overrides and is repeatable', () => {
  const rig = referenceSkeleton();
  expect(rig.height()).toBeCloseTo(1.8);
  expect(rig.stood('pelvis')[1]).toBeCloseTo(0.95);
  const raw: unknown = JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8'));
  const read = readMove(raw);
  if (!read.ok) throw new Error(read.problems.join('\n'));
  const move = read.move;
  const atApex = (a: 'small' | 'medium', b: 'huge' | 'medium') => {
    for (const row of scanMove(move, { attackerSize: a, defenderSize: b }))
      if (row.pose === 'apex' && row.outcome === 'hit') return row;
    throw new Error('apex not sampled');
  };
  const medium = atApex('medium', 'medium');
  expect(medium).toEqual(atApex('medium', 'medium'));
  expect(medium.warnings).not.toEqual(atApex('small', 'huge').warnings);
  const rows = [...scanMove(move)];
  for (const result of move.results)
    for (const key of result.poses)
      expect(rows.some((row) => row.pose === key.id && row.outcome === result.id && row.seconds === key.seconds)).toBe(
        true
      );
  expect(rows.some((row) => row.pose.includes('→'))).toBe(true);
  expect(rows.every((row) => row.warnings.every((w) => Number.isFinite(w.depthMetres)))).toBe(true);
});

test('measured radii are per wrestler and per part, omitted parts use the defaults', () => {
  const profile = readRadii({ attacker: { head: 0.13, left_forearm: 0.08 }, defender: { head: 0.09 } });
  const parts = (who: 'attacker' | 'defender') => bodyCapsules(who, referenceSkeleton(), profile[who]);
  const r = (who: 'attacker' | 'defender', p: string) => parts(who).find((c) => c.part === p)?.radius;
  expect(r('attacker', 'head')).toBe(0.13);
  expect(r('defender', 'head')).toBe(0.09);
  expect(r('attacker', 'left_forearm')).toBe(0.08);
  expect(r('defender', 'left_forearm')).toBeCloseTo(0.045);
  expect(() => readRadii({ attacker: { head: -1 } })).toThrow();
  expect(() => readRadii({ stranger: {} })).toThrow();
  expect(() => readRadii({ defender: { ears: 0.1 } })).toThrow();
});
test('adjacent samples collapse to their deepest named pose; gaps and other outcomes start new intervals', () => {
  const h: Capsule = { who: 'defender', part: 'head', start: [0, 0, 0], end: [0, 0, 0], radius: 0.1 };
  const c: Capsule = { ...h, who: 'attacker', part: 'chest', radius: 0.15 };
  const sample = (seconds: number, r: number, pose: string, outcome: 'hit' | 'miss' = 'hit') => ({
    seconds,
    pose,
    outcome,
    warnings: clippingWarnings(pose, [h, { ...c, start: [r, 0, 0], end: [r, 0, 0] }]),
  });
  const spans = [
    ...intervals([
      sample(0, 0.17, 'a'),
      sample(0.1, 0.1, 'b'),
      sample(0.2, 1, 'c'),
      sample(0.3, 0.11, 'd'),
      sample(0, 0.1, 'e', 'miss'),
    ]),
  ];
  expect(spans.map((s) => [s.outcome, s.from, s.to, s.worst.pose])).toEqual([
    ['hit', 0, 0.1, 'b'],
    ['hit', 0.3, 0.3, 'd'],
    ['miss', 0, 0, 'e'],
  ]);
});
