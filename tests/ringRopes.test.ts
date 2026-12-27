import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));

const { manDepth, matEdgeY, ropeDepth } = await import('../src/scenes/dojo/ringRopes');

const ring = { x: 480, y: 270, scale: 0.66 };

describe('the ring on the map', () => {
  it('has a mat edge that dips to the front corner', () => {
    expect(matEdgeY(ring, 480)).toBeGreaterThan(matEdgeY(ring, 360));
    expect(matEdgeY(ring, 360)).toBeCloseTo(matEdgeY(ring, 599), 0);
    // past the side corners it stays at their height
    expect(matEdgeY(ring, 100)).toBe(matEdgeY(ring, 320));
  });

  it('draws the front ropes over a man standing on the mat', () => {
    const soles = matEdgeY(ring, 480) - 20;
    expect(manDepth(ring, 480, soles + 9, soles)).toBeLessThan(ropeDepth(ring));
  });

  it('draws a man in front of the mat over the ropes, even beside a side corner', () => {
    const soles = matEdgeY(ring, 360) + 5;
    expect(soles + 9).toBeLessThan(ropeDepth(ring));
    expect(manDepth(ring, 360, soles + 9, soles)).toBeGreaterThan(ropeDepth(ring));
  });

  it('keeps the men in front in their own order', () => {
    expect(manDepth(ring, 360, 380, 371)).toBeLessThan(manDepth(ring, 360, 400, 391));
    expect(manDepth(ring, 480, 500, 491)).toBe(500);
  });
});
