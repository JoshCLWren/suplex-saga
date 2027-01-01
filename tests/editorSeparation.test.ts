import { expect, test } from 'vitest';
import raw from './fixtures/legacy-grapple-ready.json';
import { readMove } from '../src/data/moveFile/check';
import { bodySeparation, segmentClosestPoints, type Capsule } from '../src/data/moveFile/clipping';
import type { Selection } from '../tools/moves/editorEdit';
import { separatedPose } from '../tools/moves/editorSeparation';

const capsule = (who: Capsule['who'], part: Capsule['part'], start: Capsule['start'], radius = 0.2): Capsule => ({
  who,
  part,
  start,
  end: start,
  radius,
});

test('closest points on facing segments meet in the middle', () => {
  const points = segmentClosestPoints([0, 0, 0], [0, 2, 0], [0.3, 0.5, 0], [0.3, 1.5, 0]);
  expect(points.a[0]).toBeCloseTo(0);
  expect(points.b[0]).toBeCloseTo(0.3);
  expect(points.a[1]).toBeCloseTo(points.b[1]);
});

test('sideways torso sink yields a sideways nudge; stacks and grips are left alone', () => {
  const attackerChest = capsule('attacker', 'chest', [0, 1.4, 0]);
  // Defender chest 0.30 m away with 0.20 m radii: 0.10 m of sink, running sideways.
  const sunk = bodySeparation([attackerChest, capsule('defender', 'chest', [0.3, 1.4, 0])]);
  expect(sunk?.depthMetres).toBeCloseTo(0.1);
  expect(sunk?.delta[0]).toBeCloseTo(0.1);
  expect(sunk?.delta[1]).toBe(0);
  // Same sink, but stacked vertically (a carry): not an accident, leave it.
  expect(bodySeparation([attackerChest, capsule('defender', 'chest', [0, 1.7, 0])])).toBeNull();
  // A gripping hand inside the other man's chest is the pose working, not sinking.
  expect(bodySeparation([attackerChest, capsule('defender', 'left_hand', [0.3, 1.4, 0], 0.04)])).toBeNull();
  // Touching within tolerance needs nothing.
  expect(bodySeparation([attackerChest, capsule('defender', 'belly', [0.39, 1.4, 0])])).toBeNull();
});

test('separatedPose moves only the defender hips of the edited key, grips and feet kept', () => {
  const checked = readMove(raw);
  if (!checked.ok) throw new Error(checked.problems.join(','));
  const move = { ...checked.move, status: 'draft' } as typeof checked.move;
  const pose = move.results[0].poses[0];
  pose.defender.hips.forward = 0.3;
  const beforeDefender = structuredClone(pose.defender);
  const capsulesAt = (candidate: typeof move): Capsule[] => {
    const defender = candidate.results[0].poses[0].defender;
    return [
      capsule('attacker', 'chest', [0, 1.4, 0]),
      capsule('defender', 'chest', [defender.hips.forward, 1.4, defender.hips.right]),
    ];
  };
  const selection: Selection = {
    result: move.results[0].id,
    pose: pose.id,
    sizes: ['medium', 'medium'],
    pairingOnly: false,
    who: 'attacker',
    handle: 'hips',
  };
  const separated = separatedPose(move, selection, [1, 1], capsulesAt);
  const after = separated.results[0].poses[0];
  expect(after.defender.hips.forward).toBeCloseTo(0.4);
  expect(after.defender.leftHand).toEqual(beforeDefender.leftHand);
  expect(after.defender.rightFoot).toEqual(beforeDefender.rightFoot);
  expect(after.attacker).toEqual(move.results[0].poses[0].attacker);
  const paired = separatedPose(move, { ...selection, pairingOnly: true }, [1, 1], capsulesAt);
  expect(paired.results).toEqual(move.results);
  expect(paired.sizeOverrides.at(-1)?.man.hips.forward).toBeCloseTo(0.4);
  const ready = { ...move, status: 'ready' as const };
  expect(separatedPose(ready, selection, [1, 1], capsulesAt)).toBe(ready);
  const lifted = (candidate: typeof move) => [
    ...capsulesAt(candidate),
    capsule('attacker', 'hips', [0, 0.7, 0]),
    capsule('defender', 'hips', [0.3, 1.1, 0]),
  ];
  expect(separatedPose(move, selection, [1, 1], lifted)).toBe(move);
  const differentSizes = (candidate: typeof move) => [
    ...capsulesAt(candidate),
    capsule('attacker', 'hips', [0, 0.82, 0]),
    capsule('defender', 'hips', [0.3, 1.14, 0]),
  ];
  expect(separatedPose(move, selection, [1.55 / 1.8, 2.15 / 1.8], differentSizes)).not.toBe(move);

  // Already apart: the same move comes back, no gratuitous copies or churn.
  expect(separatedPose(separated, selection, [1, 1], capsulesAt)).toBe(separated);
});
