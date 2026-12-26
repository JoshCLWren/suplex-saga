import { describe, expect, it } from 'vitest';
import { SLIP_MAX, slipChance } from '../src/systems/food';

describe('slipping on spilled food', () => {
  it('never happens on a clean floor', () => {
    expect(slipChance(0)).toBe(0);
  });
  it('gets likelier with every piece of food on the floor', () => {
    for (let n = 1; n < 6; n++) expect(slipChance(n)).toBeGreaterThan(slipChance(n - 1));
  });
  it('is capped so a messy aisle still lets moves land', () => {
    expect(slipChance(100)).toBe(SLIP_MAX);
    expect(SLIP_MAX).toBeLessThan(0.5);
  });
});
