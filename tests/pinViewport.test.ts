import { expect, test } from 'vitest';
import { fitHorizontal } from '../src/scenes/stage/camera';

function expectInFrame(width: number, desiredZoom: number, centre: number, bounds: readonly [number, number]) {
  const { z, x } = fitHorizontal(width, desiredZoom, centre, bounds);
  for (const edge of bounds) {
    const pixel = width / 2 + (edge - x) * z;
    expect(pixel).toBeGreaterThanOrEqual(width * 0.03 - 0.001);
    expect(pixel).toBeLessThanOrEqual(width * 0.97 + 0.001);
  }
  return { z, x };
}

test('the large covering wrestler stays in view when a smaller opponent is down at either phone edge', () => {
  for (const width of [360, 390]) {
    const right = expectInFrame(width, 1, width - 55, [width - 270, width + 36]);
    const left = expectInFrame(width, 1, 55, [-36, 270]);
    expect(right.z).toBeLessThan(1);
    expect(left.z).toBeCloseTo(right.z);
    expect(right.x).toBe(width / 2);
    expect(left.x).toBe(width / 2);
  }
});

test('the cover still uses a close camera on larger screens when the full scene fits', () => {
  for (const width of [844, 1280]) {
    const fitted = expectInFrame(width, 1.8, width * 0.6, [width * 0.4, width * 0.7]);
    expect(fitted.z).toBe(1.8);
    expect(fitted.x).not.toBe(width / 2);
  }
});

test('a wider approach remains in view even when the previous frame was zoomed in', () => {
  const width = 390;
  const fit = expectInFrame(width, 2.3, 320, [20, 426]);
  expect(fit.z).toBeLessThan(1);
  const covered = expectInFrame(width, fit.z, 320, [145, 426]);
  expect(covered.z).toBeLessThanOrEqual(fit.z);
});
