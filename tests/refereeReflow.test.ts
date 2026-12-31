import { expect, it } from 'vitest';
import { refereeReflow, reflowCoordinateTween } from '../src/scenes/stage/refereeReflow';
import type { RingGeometry } from '../src/scenes/stage/types';

const portrait: RingGeometry = {
  left: 8,
  right: 382,
  top: 495,
  bottom: 566,
  postLeft: -11,
  postRight: 401,
  postY: 355,
};
const landscape: RingGeometry = {
  left: 272,
  right: 572,
  top: 189,
  bottom: 236,
  postLeft: 260,
  postRight: 584,
  postY: 79,
};

it('keeps the official at the new mat home and preserves physical offsets through rotation', () => {
  const a = refereeReflow(portrait, landscape, 189.5, 121.3);
  const b = refereeReflow(landscape, portrait, 121.3, 189.5);
  expect(a.x(195)).toBe(422);
  expect(a.y(499.26)).toBeCloseTo(191.82);
  expect(a.x(255) - a.x(195)).toBeCloseTo((60 * 121.3) / 189.5);
  expect(b.x(a.x(255))).toBeCloseTo(255, 8);
  expect(b.y(a.y(525))).toBeCloseTo(525, 8);
});

it('rebases an official walking/count approach tween without changing its progress or callback', () => {
  const t = { start: 100, previous: 120, current: 130, end: 200, getEndValue: () => 200, progress: 0.3 };
  const map = (value: number) => 300 + (value - 100) * 0.5;
  reflowCoordinateTween(t, map);
  expect([t.start, t.previous, t.current, t.end, t.progress]).toEqual([300, 310, 315, 350, 0.3]);
  reflowCoordinateTween(t, (value) => 100 + (value - 300) * 2);
  expect([t.start, t.previous, t.current, t.end, t.progress]).toEqual([100, 120, 130, 200, 0.3]);
});
