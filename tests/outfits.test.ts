import { describe, expect, it } from 'vitest';
import { ALL_WRESTLER_LIST, buildAreaMatch, buildJailbreakRiotMatch } from '../src/data/roster';
import { gameState } from '../src/systems/gameState';

const fan = ALL_WRESTLER_LIST[8].id;

describe('men who are not wrestling are dressed for it', () => {
  it('puts a heckling fan in street clothes, with his own picture', () => {
    const [rival] = buildAreaMatch('street_fight', fan, 1, { isFanChallenge: true }).rivals;
    expect(rival.appearance.outfit).toBe('fan');
    expect(rival.spriteKey.endsWith('_fan')).toBe(true);
  });

  it('leaves an ordinary street fight in wrestling gear', () => {
    expect(buildAreaMatch('street_fight', fan, 1).rivals[0].appearance.outfit).toBeUndefined();
  });

  it('puts police in uniform and cap at the parole bout and the jail riot', () => {
    const officers = [...gameState.createCopWrestlerMatch().rivals, ...buildJailbreakRiotMatch(undefined, 1, 1).rivals];
    expect(officers.length).toBeGreaterThan(1);
    for (const cop of officers) {
      expect(cop.appearance).toMatchObject({ outfit: 'cop', headgear: 'police_cap' });
      expect(cop.spriteKey.endsWith('_cop')).toBe(true);
    }
  });
});
