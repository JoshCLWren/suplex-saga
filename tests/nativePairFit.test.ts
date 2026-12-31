import { expect, test } from 'vitest';
import { fitHorizontal, fitVertical } from '../src/scenes/stage/camera';
import { includePairWorldBounds, pairCanvasCentre, projectedPairBounds } from '../src/scenes/three/pairBounds';
import { MATCH_STAGE_TURN } from '../src/scenes/three/matchAngle';

test('projected body bounds account for both depth and measured body radius', () => {
  const bounds = projectedPairBounds([
    { who: 'defender', part: 'head', start: [-3, 1, 1], end: [-3, 1, 1.2], radius: 0.2 },
    { who: 'attacker', part: 'left_foot', start: [1, 0, 0], end: [1.1, 0, 0], radius: 0.1 },
  ]);
  expect(bounds?.[0]).toBeCloseTo(-3 * Math.cos(MATCH_STAGE_TURN) + 1.2 * Math.sin(MATCH_STAGE_TURN) - 0.32);
  expect(bounds?.[1]).toBeCloseTo(1.1 * Math.cos(MATCH_STAGE_TURN) + 0.22);
});

test('Snap Suplex projected bounds cross the old pair canvas edge; compensate a narrower camera centre without moving the world pose', () => {
  const bounds = [-3.563, 1.268] satisfies readonly [number, number];
  const half = 832 / 128 / 2;
  const centre = pairCanvasCentre(bounds, 0, half);
  expect(centre).toBeLessThan(0);
  expect(bounds[0] - centre).toBeGreaterThanOrEqual(-half - 1e-8);
  expect(bounds[1] - centre).toBeLessThanOrEqual(half);
  expect(pairCanvasCentre([-1, 1], 0, half)).toBe(0);
  for (const direction of [-1, 1] as const) {
    const origin = 110;
    const metre = 105;
    for (const point of bounds) {
      // Sprite moves by camera shift; rendered point moves by inverse shift.
      expect(origin + direction * centre * metre + direction * (point - centre) * metre).toBeCloseTo(
        origin + direction * point * metre
      );
    }
    const initial = includePairWorldBounds(undefined, [-1, 1], origin, direction, metre);
    const fit = includePairWorldBounds(initial, bounds, origin, direction, metre);
    expect(fit[0]).toBeLessThanOrEqual(initial[0]);
    expect(fit[1]).toBeGreaterThanOrEqual(initial[1]);
    expect(includePairWorldBounds(fit, [-0.8, 0.8], origin, direction, metre)).toEqual(fit);
    const viewport = fitHorizontal(390, 1, origin, fit);
    for (const x of fit) {
      const pixel = 195 + (x - viewport.x) * viewport.z;
      expect(pixel).toBeGreaterThanOrEqual(390 * 0.03 - 0.001);
      expect(pixel).toBeLessThanOrEqual(390 * 0.97 + 0.001);
    }
  }
});

test('fits the entire tall authored lift between top and bottom HUD edges without changing the world metre', () => {
  for (const view of [
    { top: 80, bottom: 856 },
    { top: 80, bottom: 268 },
    { top: 80, bottom: 576 },
  ]) {
    const metre = (view.bottom - view.top) * 0.35;
    const floor = view.bottom * 0.92;
    const bounds = [floor - 3 * metre, floor + 0.15 * metre] satisfies readonly [number, number];
    const mid = (view.top + view.bottom) / 2;
    const fit = fitVertical(view, 1.1, floor - metre, bounds);
    expect(fit.z).toBeLessThan(1.1);
    for (const y of bounds) {
      const px = mid + (y - fit.y) * fit.z;
      expect(px).toBeGreaterThanOrEqual(view.top + (view.bottom - view.top) * 0.03 - 1e-6);
      expect(px).toBeLessThanOrEqual(view.bottom - (view.bottom - view.top) * 0.03 + 1e-6);
    }
    expect((metre * fit.z) / (2 * metre * fit.z)).toBeCloseTo(0.5, 10);
  }
  const view = { top: 80, bottom: 856 };
  expect(fitVertical(view, 1, 450, [200, 700])).toEqual({ z: 1, y: 450 });
});
