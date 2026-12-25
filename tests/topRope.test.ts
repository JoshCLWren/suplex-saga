import { describe, expect, it } from 'vitest';
import { escapeFromTopChance, recoverChance } from '../src/systems/moveRules';

describe('a downed man with somebody up top', () => {
  it('sometimes moves in time, more often the fresher he is', () => {
    const fresh = escapeFromTopChance({ hpRatio: 1, staRatio: 1 });
    const spent = escapeFromTopChance({ hpRatio: 0, staRatio: 0 });
    expect(spent).toBeGreaterThan(0);
    expect(fresh).toBeGreaterThan(spent);
    expect(fresh).toBeLessThan(recoverChance({ hpRatio: 1, staRatio: 1 }));
  });
});
