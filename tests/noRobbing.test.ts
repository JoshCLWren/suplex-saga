import { describe, expect, it } from 'vitest';
import { gameState } from '../src/systems/gameState';

describe('nobody on the map can be robbed (#172)', () => {
  it('never offers a goal that asks for a robbery or a knockout', () => {
    for (let i = 0; i < 100; i++) {
      const offer = gameState.ensureGoalOffer(true);
      for (const goal of [offer.good, offer.bad]) {
        if (!goal) continue;
        expect(['rob_rival', 'spare_rival', 'overworld_ko']).not.toContain(goal.kind);
      }
    }
  });
});
