import { expect, test } from 'vitest';
import { type Hang, STEP, swing, type Weight } from '../src/data/moveFile/loose';
import { length, sub, type Vec } from '../src/data/moveFile/vec';

const run = (hang: (t: number) => Hang, seconds: number): Weight => {
  let weight = swing(undefined, hang(0));
  for (let t = STEP; t <= seconds; t += STEP) weight = swing(weight, hang(t));
  return weight;
};
const arm = (root: Vec, rest: Vec): Hang => ({ root, rest, reach: 0.6, firm: 8 });

test('an arm that would point up falls to hang below the shoulder', () => {
  const { at } = run(() => arm([0, 1.5, 0], [0.05, 2.1, 0]), 2);
  expect(at[1]).toBeLessThan(1.1);
  expect(length(sub(at, [0, 1.5, 0]))).toBeLessThanOrEqual(0.6001);
});

test('it lags behind a shoulder that moves, then settles', () => {
  const moving = (t: number) => arm([Math.min(t, 0.3) * 3, 1.5, 0], [Math.min(t, 0.3) * 3, 0.9, 0]);
  expect(run(moving, 0.3).at[0]).toBeLessThan(0.75);
  expect(run(moving, 3).at[0]).toBeCloseTo(0.9, 1);
});

test('the same moment is the same every time, and nothing goes through the mat', () => {
  const low = () => arm([0, 0.2, 0], [0.5, 0.5, 0]);
  expect(run(low, 1)).toEqual(run(low, 1));
  expect(run(low, 1).at[1]).toBeGreaterThanOrEqual(0.06);
});

test('a braced limb cannot trail far behind a fast turn', () => {
  const flung = (t: number): Hang => ({ ...arm([0, 1.5, 0], [t < 0.5 ? 0.6 : -0.6, 1.5, 0]), give: 0.1 });
  expect(length(sub(run(flung, 0.52).at, [-0.6, 1.5, 0]))).toBeLessThanOrEqual(0.7);
  expect(length(sub(run(flung, 0.4).at, [0.6, 1.5, 0]))).toBeLessThanOrEqual(0.1001);
});

test('near the mat a braced limb keeps both limits', () => {
  const hang: Hang = { root: [0, 0.5, 0], rest: [0, 0, 0], reach: 0.6, firm: 70, give: 0.1 };
  const { at } = swing({ at: [0.2, 0, 0], before: [0.2, 0, 0] }, hang);
  expect(at[1]).toBeCloseTo(0.06);
  expect(length(sub(at, hang.rest))).toBeLessThanOrEqual(0.1001);
});
