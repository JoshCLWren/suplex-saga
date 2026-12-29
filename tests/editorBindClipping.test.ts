import { expect, test } from 'vitest';
import { bindSelfOverlaps, clippingWarnings, type Capsule } from '../src/data/moveFile/clipping';

const hips: Capsule = { who: 'attacker', part: 'hips', start: [0, 1, 0], end: [0, 1, 0], radius: 0.32 };
const chest: Capsule = { ...hips, part: 'chest', start: [0, 1.305, 0], end: [0, 1.55, 0], radius: 0.46 };
test('bulky rest geometry: ignore neutral self overlap, retain deeper bends and unadjusted opponent warnings', () => {
  expect(clippingWarnings('stand', [hips, chest])[0].depthMetres).toBeCloseTo(0.475);
  const bind = bindSelfOverlaps([hips, chest, { ...hips, who: 'defender' }]);
  expect(clippingWarnings('stand', [chest, hips], 0.02, bind)).toEqual([]);
  expect(clippingWarnings('bend', [hips, { ...chest, start: [0, 1.205, 0] }], 0.02, bind)[0].depthMetres).toBeCloseTo(
    0.1
  );
  const opponent: Capsule = { ...hips, who: 'defender' };
  expect(clippingWarnings('hold', [opponent, chest], 0.02, bind)).toEqual(clippingWarnings('hold', [opponent, chest]));
  const hand: Capsule = { ...chest, part: 'left_hand', start: hips.start, end: hips.end, radius: 0.04 };
  expect(clippingWarnings('fold', [hand, hips], 0.02, bind)).toHaveLength(1);
});
