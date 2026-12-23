import { describe, expect, it } from 'vitest';
import { CORNER, noCornerHelp, rivalWants } from '../src/systems/cornerHelp';

describe('help from the manager', () => {
  it('needs a hired manager who is at the ring', () => {
    expect(noCornerHelp({}, 'eddie_vane')).toBeNull();
    expect(noCornerHelp({}, null)).toMatch(/hire a manager/i);
    expect(noCornerHelp({ areaMatchType: 'street' as never }, 'eddie_vane')).toMatch(/not here/i);
  });

  it('gives a rival a shake when he is hurt, a can when he is only tired, and nothing when he is fine', () => {
    const man = { hp: 100, maxHp: 100, sta: 100, maxSta: 100 };
    expect(rivalWants(man)).toBeNull();
    expect(rivalWants({ ...man, sta: 100 * CORNER.rivalTiredBelow - 1 })).toBe('electrolyte');
    expect(rivalWants({ ...man, sta: 1, hp: 100 * CORNER.rivalHurtBelow - 1 })).toBe('protein_shake');
  });
});
