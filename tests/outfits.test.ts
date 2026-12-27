import { describe, expect, it } from 'vitest';
import { buildJailbreakRiotMatch } from '../src/data/roster';
import { gameState } from '../src/systems/gameState';

describe('men who are not wrestling are dressed for it', () => {
  it('puts police in uniform and cap at the parole bout and the jail riot', () => {
    const officers = [...gameState.createCopWrestlerMatch().rivals, ...buildJailbreakRiotMatch(undefined, 1, 1).rivals];
    expect(officers.length).toBeGreaterThan(1);
    for (const cop of officers) {
      expect(cop.appearance).toMatchObject({ outfit: 'cop', headgear: 'police_cap' });
      expect(cop.spriteKey.endsWith('_cop')).toBe(true);
    }
  });
});
