import { describe, expect, it } from 'vitest';
import { alignSupportBottom, fitPerch } from '../src/scenes/stage/perchCamera';
import { farTurnbuckleTop } from '../src/scenes/three/ring3d';
import { ARENA_RING_BOUNDS } from '../src/scenes/battle/ringGeometry';

const view = { width: 390, top: 84, bottom: 588 };
const screenX = (x: number, zoom: number) => view.width / 2 + (x - view.width / 2) * zoom;
const screenY = (y: number, zoom: number) => view.bottom + (y - view.bottom) * zoom;

describe('portrait turnbuckle camera', () => {
  it.each([
    { left: 45, right: 455, top: 110 },
    { left: -65, right: 345, top: 110 },
    { left: -65, right: 455, top: 110 },
    { left: 45, right: 345, top: -15 },
  ])('fits both silhouettes and the mat without shifting the world: %j', (bounds) => {
    const zoom = fitPerch(view, bounds);
    expect(zoom).toBeLessThan(1);
    expect(screenX(bounds.left, zoom)).toBeGreaterThanOrEqual(view.width * 0.03 - 0.01);
    expect(screenX(bounds.right, zoom)).toBeLessThanOrEqual(view.width * 0.97 + 0.01);
    expect(screenY(bounds.top, zoom)).toBeGreaterThan(view.top);
    expect(screenY(view.bottom, zoom)).toBe(view.bottom);
  });
  it('does not shrink when the complete raised pose already fits', () => {
    expect(fitPerch(view, { left: 35, right: 350, top: 120 })).toBe(1);
  });
});

it('uses the rendered far turnbuckle top instead of the retired painted post anchor', () => {
  const [x, y] = farTurnbuckleTop();
  expect(x).toBeCloseTo(0.2222648439);
  expect(y).toBeCloseTo(0.4024298659);
  expect(ARENA_RING_BOUNDS.arena_indie.postX).toBe(x);
  expect(ARENA_RING_BOUNDS.arena_indie.postTopY).toBe(y);
});

it('sets the real alpha bottom (not the padded cell origin) exactly on the pad', () => {
  const padY = 362;
  const visibleBottom = 221 / 224;
  for (const origin of [1, 220 / 224]) {
    const y = alignSupportBottom(padY, 263, origin, visibleBottom);
    expect(y + 263 * (visibleBottom - origin)).toBeCloseTo(padY);
  }
});
