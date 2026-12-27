import { describe, expect, it } from 'vitest';
import { CHECK_OUT_PER_MATCH, checkOut, inHospital, recordHospitalStays, stayLength } from '../src/systems/hospital';
import { createMatchAgainstWrestler, notFreeToEnter, type BookingState } from '../src/systems/state/booking';
import { ALL_WRESTLER_LIST } from '../src/data/roster';
import type { SaveData } from '../src/types';

const man = (id: string) => ({ id, injuries: [], neckInjury: false }) as unknown as SaveData['wrestlers'][string];

const save = (): SaveData =>
  ({
    rosterIds: ['rocco', 'partner'],
    cash: 200,
    wrestlers: { rocco: man('rocco'), partner: man('partner'), rival: man('rival') },
  }) as unknown as SaveData;

const outCold = (templateId: string) => ({ templateId, injury: null, outCold: true });

describe('the hospital', () => {
  it('keeps a man longer the worse it was', () => {
    expect(stayLength(false, false)).toBe(1);
    expect(stayLength(true, false)).toBe(2);
    expect(stayLength(true, true)).toBe(3);
  });

  it('takes in partners and rivals knocked out cold, and nobody who was only beaten', () => {
    const data = save();
    const news = recordHospitalStays(data, [outCold('partner'), { templateId: 'rival', injury: null }]);
    expect(inHospital(data, 'partner')).toBe(true);
    expect(inHospital(data, 'rival')).toBe(false);
    expect(news).toHaveLength(1);
  });

  it('never holds your captain', () => {
    const data = save();
    recordHospitalStays(data, [outCold('rocco')]);
    expect(inHospital(data, 'rocco')).toBe(false);
  });

  it('counts a stay down by one for each match missed', () => {
    const data = save();
    recordHospitalStays(data, [{ templateId: 'rival', injury: 'sore_shoulder', outCold: true }]);
    recordHospitalStays(data, []);
    expect(inHospital(data, 'rival')).toBe(true);
    recordHospitalStays(data, []);
    expect(inHospital(data, 'rival')).toBe(false);
  });

  it('lets you pay your own man out early, and nobody else', () => {
    const data = save();
    recordHospitalStays(data, [outCold('partner'), outCold('rival')]);
    expect(checkOut(data, 'rival')).toBe(false);
    expect(checkOut(data, 'partner')).toBe(true);
    expect(data.cash).toBe(200 - CHECK_OUT_PER_MATCH);
    expect(inHospital(data, 'partner')).toBe(false);
  });

  it('keeps a hospitalised man out of the Battle Royal and the Gauntlet', () => {
    const data = save();
    recordHospitalStays(data, [outCold('rival')]);
    expect(notFreeToEnter({ data } as BookingState).has('rival')).toBe(true);
  });

  it('does not pick a hospitalised man as the tag partner', () => {
    const [target, hurt, fit] = ALL_WRESTLER_LIST.map((w) => w.id);
    const data = {
      ...save(),
      rivalStables: [{ id: 'crew', name: 'Crew', memberIds: [target, hurt, fit] }],
      wrestlers: { [hurt]: { ...man(hurt), hospitalMatches: 1 } },
    } as unknown as SaveData;
    const gs = {
      data,
      isWrestlerJailed: () => false,
      getAverageLevel: () => 1,
      getActiveRoster: () => [{}, {}],
    } as unknown as BookingState;
    const match = createMatchAgainstWrestler(gs, target, 'crew', { forcedFormat: 'tag' });
    expect(match?.rivals.map((r) => r.id)).toEqual([target, fit]);
  });
});
