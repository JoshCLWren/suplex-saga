import { describe, expect, it } from 'vitest';
import { getMove } from '../src/data/moves';
import { climbChance, climbKind } from '../src/systems/climbChance';
import { whyNot } from '../src/systems/moveRules';

describe('how keen a rival is to go up top', () => {
  it('sorts wrestlers by type', () => {
    expect(climbKind('High-Flyer', [])).toBe('flyer');
    expect(climbKind('All-Rounder', ['High Flyer'])).toBe('flyer');
    expect(climbKind('Showman', [])).toBe('flyer');
    expect(climbKind('Giant', [])).toBe('heavy');
    expect(climbKind('Technician', [])).toBe('other');
  });

  it('sends a flyer up most often and a big man least', () => {
    expect(climbChance('flyer', 'down')).toBeGreaterThan(climbChance('other', 'down'));
    expect(climbChance('other', 'down')).toBeGreaterThan(climbChance('heavy', 'down'));
    expect(climbChance('flyer', 'down')).toBeGreaterThan(climbChance('flyer', 'up'));
    expect(climbChance('heavy', 'up')).toBeLessThan(climbChance('other', 'up'));
  });

  it('has a dive that works on a standing man', () => {
    const me = { sta: 80, maxSta: 100, momentum: 40, injury: null, onTop: true };
    const foe = { stance: 'up' as const, hpRatio: 1, staRatio: 1 };
    expect(whyNot(getMove('Missile Dropkick'), me, foe)).toBeNull();
    expect(whyNot(getMove('Diving Crossbody'), me, foe)).toBeNull();
  });
});
