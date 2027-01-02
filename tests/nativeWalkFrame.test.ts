import { expect, test } from 'vitest';
import { POSE } from '../src/systems/paperDoll';
import { distanceWalkFrame } from '../src/scenes/stage/nativeWalkFrame';

test('distance-driven phase cycles through the four existing atlas cells', () => {
  const frames = [0, 17, 33, 49, 65].map((px) => distanceWalkFrame(px, 100));
  expect(frames).toEqual([61, 62, 63, 64, 61]);
});
test('mirroring and viewport scale leave the gait phase identical', () => {
  expect(distanceWalkFrame(-33, 100)).toBe(distanceWalkFrame(66, 200));
  expect(distanceWalkFrame(33, 100)).toBe(POSE.CYCLE + 2);
});
test('zero distance or invalid scale never advance the pose', () => {
  expect(distanceWalkFrame(0, 100)).toBe(POSE.CYCLE);
  expect(distanceWalkFrame(100, 0)).toBe(POSE.CYCLE);
  expect(distanceWalkFrame(NaN, 100)).toBe(POSE.CYCLE);
});
