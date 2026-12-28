import { expect, it } from 'vitest';
import { placePair, ringPose } from '../src/scenes/three/matchMotion';

const point = (x: number, z = 0) => ({ x, y: 0, z });
const up = { down: false, ko: false, stance: 'up' as const };

it('keeps a beaten or defeated wrestler down even if a turn clears his stance', () => {
  expect(ringPose({ ...up, down: true })).toBe('down');
  expect(ringPose({ ...up, ko: true })).toBe('down');
  expect(ringPose({ ...up, stance: 'down' })).toBe('down');
  expect(ringPose({ ...up, stance: 'back' })).toBe('back');
  expect(ringPose(up)).toBe('up');
});

it('transforms both clips together and mirrors by actual position after a suplex', () => {
  const samples = [point(-0.04), point(0.66), point(-0.63), point(-2.33, -0.22)];
  const start = [point(-0.45), point(0.45)];
  const placement = placePair(start, samples, false);
  const reversed = placePair([...start].reverse(), samples, false);
  expect(placement.direction).toBe(1);
  expect(reversed.direction).toBe(-1);
  expect(reversed.x).toBeCloseTo(-placement.x);
  const finish = samples.slice(2).map((p) => point(placement.x + p.x, placement.z + p.z));
  expect(finish[0].x - finish[1].x).toBeCloseTo(1.7);
  expect(placePair(finish, samples, false).direction).toBe(-1);
});

it('anchors the prone target of a mat move on both axes', () => {
  const from = [point(0.7), point(-0.35, 0.21)];
  const samples = [point(-1.06), point(-0.45), point(-1, 0.51), point(-0.45)];
  const p = placePair(from, samples, true);
  expect(p.x + p.direction * samples[1].x).toBeCloseTo(from[1].x);
  expect(p.z + p.direction * samples[1].z).toBeCloseTo(from[1].z);
});
