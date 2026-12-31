import { describe, expect, it } from 'vitest';
import { pinPlacement } from '../src/scenes/battle/pinPlacement';

describe('model-derived pin cover composition', () => {
  const ring = { left: 20, right: 370 };
  it('keeps the attacker on the same mat line and the official within reach inside the ring', () => {
    const p = pinPlacement({ x: 195, y: 477 }, 1, 130, 163, ring);
    expect(p.coverX).toBeCloseTo(176.8);
    expect(p.coverY).toBe(477);
    expect(p.refX).toBeCloseTo(312.36);
    expect(p.refY).toBeCloseTo(467.22);
    expect(p.refSide).toBe(1);
  });
  it('mirrors cover direction and puts the nearby official on the open side at both edges', () => {
    const a = pinPlacement({ x: 100, y: 480 }, 1, 170, 130, ring);
    const b = pinPlacement({ x: 290, y: 480 }, -1, 170, 130, ring);
    expect(a.coverX + b.coverX).toBeCloseTo(390);
    expect(a.refX + b.refX).toBeCloseTo(390);
    expect(a.refSide).toBe(1);
    expect(b.refSide).toBe(-1);
  });
  it('does not put the counting origin outside a narrow ring even on unusually large models', () => {
    const p = pinPlacement({ x: 70, y: 100 }, 1, 270, 300, { left: 10, right: 140 });
    expect(p.refX).toBeGreaterThanOrEqual(10);
    expect(p.refX).toBeLessThanOrEqual(140);
    expect(p.refY).toBeLessThan(p.coverY);
  });
});
