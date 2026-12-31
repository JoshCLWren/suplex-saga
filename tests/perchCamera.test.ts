import { describe, expect, it } from 'vitest';
import { fitPerch } from '../src/scenes/stage/perchCamera';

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
