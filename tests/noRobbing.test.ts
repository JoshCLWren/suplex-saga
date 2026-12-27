import { describe, expect, it } from 'vitest';
import { gameState } from '../src/systems/gameState';

describe('nobody on the map can be robbed (#172)', () => {
  it('replaces an old save goal that asked for a robbery or a knockout', () => {
    for (const dead of ['rob_rival', 'spare_rival', 'overworld_ko']) {
      const offer = gameState.ensureGoalOffer(true);
      (offer.bad as { kind: string }).kind = dead;
      expect(gameState.ensureGoalOffer().bad.kind).not.toBe(dead);
    }
  });
});
