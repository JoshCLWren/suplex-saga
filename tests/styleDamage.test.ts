import { describe, expect, it } from 'vitest';
import { ALL_WRESTLER_LIST } from '../src/data/roster';
import { getStyleEffectiveness } from '../src/data/styles';
import { rawDamage, rivalStyleCap, styleMultiplier } from '../src/systems/damage';
import { rivalEdge } from '../src/systems/matchRules';
import type { WrestlerTemplate } from '../src/types';

/** What a fresh man takes off a fresh man with an average blow, before luck, in a first match. */
function hit(a: WrestlerTemplate, t: WrestlerTemplate, rival: boolean): number {
  const chart = getStyleEffectiveness(a.styles, t.styles).multiplier;
  let sum = 0;
  for (const plainStrike of [true, false]) {
    const stat = plainStrike ? a.baseStats.strike : a.baseStats.grapple;
    sum += rawDamage(stat, 1.2, t.baseStats.def) * styleMultiplier(chart, { rival, plainStrike, level: 1 });
  }
  return (sum / 2) * (rival ? rivalEdge(0).damage : 1);
}

describe('a fresh player against a fresh rival of the same level', () => {
  it('trades about the same damage when the styles are not in it', () => {
    for (const man of ALL_WRESTLER_LIST) {
      const plain = { ...man, styles: [] };
      expect(hit(plain, plain, true) / hit(plain, plain, false)).toBeCloseTo(rivalEdge(0).damage, 5);
    }
    expect(rivalEdge(0).damage).toBeLessThan(1.05);
  });

  it('softens a resisted blow for the player as far as a rival bonus is capped', () => {
    for (const level of [1, 2, 3]) {
      const floor = 1 / rivalStyleCap(level);
      expect(styleMultiplier(0.25, { rival: false, plainStrike: true, level })).toBe(floor);
      expect(styleMultiplier(0.25, { rival: true, plainStrike: true, level })).toBe(0.25);
      expect(styleMultiplier(4, { rival: false, plainStrike: true, level })).toBe(4);
      expect(styleMultiplier(4, { rival: true, plainStrike: true, level })).toBe(rivalStyleCap(level));
    }
    expect(styleMultiplier(0, { rival: false, plainStrike: true, level: 1 })).toBe(0);
    expect(styleMultiplier(0, { rival: false, plainStrike: false, level: 1 })).toBe(0.25);
  });

  it('is not left far behind by any matchup he can hurt, across the whole roster', () => {
    let dealt = 0;
    let taken = 0;
    for (const a of ALL_WRESTLER_LIST) {
      for (const b of ALL_WRESTLER_LIST) {
        if (a === b) continue;
        const out = hit(a, b, false);
        const back = hit(b, a, true);
        dealt += out;
        taken += back;
        if (getStyleEffectiveness(a.styles, b.styles).multiplier > 0) expect(out / back).toBeGreaterThan(0.25);
      }
    }
    expect(dealt / taken).toBeGreaterThan(1);
    expect(dealt / taken).toBeLessThan(1.35);
  });
});
