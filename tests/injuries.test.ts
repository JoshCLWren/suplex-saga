import { describe, expect, it } from 'vitest';
import { boutInjury, injuryStrength, recordMatchInjuries, simulatedInjury } from '../src/systems/injuries';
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

  const rival = (injury: InjuryKind | null, rest = {}) => ({
    templateId: 'theirs',
    injury,
    ko: false,
    activeSlot: 0,
    hp: 40,
    maxHp: 100,
    ...rest,
  });

  it('stays with a rival until after his next match', () => {
    const data = save();
    recordMatchInjuries(data, [], [rival('tweaked_back')]);
    expect(data.wrestlers.theirs.injuries).toEqual(['tweaked_back']);
    // his next match: he starts it hurt, and it is gone at the bell
    recordMatchInjuries(data, [], [rival(boutInjury(data.wrestlers.theirs.injuries))]);
    expect(data.wrestlers.theirs.injuries).toEqual([]);
  });

  it('is not healed for a rival who never got into the match', () => {
    const data = save();
    data.wrestlers.theirs.injuries = ['sore_shoulder'];
    recordMatchInjuries(data, [], [rival('sore_shoulder', { activeSlot: -1, hp: 100 })]);
    expect(data.wrestlers.theirs.injuries).toEqual(['sore_shoulder']);
  });

  it('heals for the man who wins a royal after you are thrown out, when nobody holds a slot', () => {
    const data = save();
    data.wrestlers.theirs.injuries = ['sore_shoulder'];
    recordMatchInjuries(data, [], [rival('sore_shoulder', { activeSlot: -1, hp: 100 })], true);
    expect(data.wrestlers.theirs.injuries).toEqual([]);
  });

  it('heals after a match elsewhere in the world, which can also hurt him again', () => {
    const data = save();
    const man = data.wrestlers.theirs;
    man.injuries = ['sprained_wrist', 'bruised_ribs'];
    expect(simulatedInjury(man, 0)).toBe(false);
    expect(man.injuries).toEqual([]);
    expect(simulatedInjury(man, 1)).toBe(true);
    expect(man.injuries).toHaveLength(1);
  });

  it('locks one kind of move at a time, ahead of bruised ribs', () => {
    expect(boutInjury([])).toBeNull();
    expect(boutInjury(['bruised_ribs'])).toBe('bruised_ribs');
    expect(boutInjury(['bruised_ribs', 'sore_shoulder', 'tweaked_back'])).toBe('sore_shoulder');
  });
});
