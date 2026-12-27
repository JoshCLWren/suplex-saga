import { describe, expect, it } from 'vitest';
import { boutInjury, injuryStrength, recordMatchInjuries } from '../src/systems/injuries';
import type { InjuryKind, SaveData } from '../src/types';

function save(): SaveData {
  const man = () => ({ injuries: [] as InjuryKind[], neckInjury: false });
  return { rosterIds: ['mine'], wrestlers: { mine: man(), theirs: man() } } as unknown as SaveData;
}

describe('an injury from a match', () => {
  it('stays with your man after the bell, once', () => {
    const data = save();
    const units = [{ templateId: 'mine', injury: 'sprained_wrist' as const }];
    recordMatchInjuries(data, units);
    recordMatchInjuries(data, units);
    expect(data.wrestlers.mine.injuries).toEqual(['sprained_wrist']);
    expect(boutInjury(data.wrestlers.mine.injuries)).toBe('sprained_wrist');
    expect(injuryStrength(data.wrestlers.mine)).toBe(0.9);
  });

  it('is not kept for a rival, who has no way to heal it yet', () => {
    const data = save();
    recordMatchInjuries(data, [{ templateId: 'theirs', injury: 'tweaked_back' }]);
    expect(data.wrestlers.theirs.injuries).toEqual([]);
  });

  it('locks one kind of move at a time, ahead of bruised ribs', () => {
    expect(boutInjury([])).toBeNull();
    expect(boutInjury(['bruised_ribs'])).toBe('bruised_ribs');
    expect(boutInjury(['bruised_ribs', 'sore_shoulder', 'tweaked_back'])).toBe('sore_shoulder');
  });
});
