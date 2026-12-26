import { describe, expect, it } from 'vitest';
import { breakFreeChance, escapeChoice, HOLD_COST, reverseChance, wrenchDamage } from '../src/systems/holds';

const fresh = { hpRatio: 1, staRatio: 1 };
const spent = { hpRatio: 0.1, staRatio: 0.05 };

describe('a locked hold', () => {
  it('is easier to get out of while fresh, and harder against a specialist', () => {
    expect(breakFreeChance(fresh, false)).toBeGreaterThan(breakFreeChance(spent, false));
    expect(breakFreeChance(fresh, true)).toBeLessThan(breakFreeChance(fresh, false));
  });

  it('cannot be reversed without the stamina, and reversing is harder than breaking free', () => {
    expect(reverseChance(fresh, HOLD_COST.reverse - 1, false)).toBe(0);
    expect(reverseChance(fresh, 100, false)).toBeLessThan(breakFreeChance(fresh, false));
  });

  it('wears him out within a few turns but never in one', () => {
    const one = wrenchDamage(1.2, 100, false);
    expect(one).toBeGreaterThan(8);
    expect(one).toBeLessThan(25);
  });

  it('a worn computer wrestler goes for the ropes, and never taps while the odds say he would not', () => {
    expect(escapeChoice(spent, 5, { tapOdds: 0, ropes: true, roll: 0 })).toBe('ropes');
    expect(escapeChoice(fresh, 100, { tapOdds: 0, ropes: false, roll: 0.2 })).toBe('break');
    expect(escapeChoice(spent, 5, { tapOdds: 0.8, ropes: true, roll: 0.1 })).toBe('tap');
  });
});
