import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultSave, gameState } from '../src/systems/gameState';
import { guardGossip } from '../src/systems/guard';

describe('the jail guard', () => {
  beforeEach(() => {
    gameState.data = createDefaultSave();
  });

  it('takes time off for an autograph once, and adds it for mouthing off once', () => {
    gameState.imprisonPlayer('test');
    const left = () => gameState.data.jailSentence!.remainingSeconds;
    const start = left();
    expect(gameState.signForGuard()).toBe(true);
    expect(left()).toBeLessThan(start);
    expect(gameState.signForGuard()).toBe(false);
    const after = left();
    expect(gameState.mouthOffToGuard()).toBe(true);
    expect(left()).toBeGreaterThan(after);
    expect(gameState.mouthOffToGuard()).toBe(false);
  });

  it('starts over with a new sentence, and only gossips about what is so', () => {
    expect(gameState.signForGuard()).toBe(true);
    expect(gameState.signForGuard()).toBe(false);
    gameState.imprisonPlayer('again');
    expect(gameState.signForGuard()).toBe(true);
    expect(guardGossip({ inside: [], champion: 'A' }, 0.99)).toContain('A has the singles belt');
    expect(guardGossip({ inside: ['B', 'C'], champion: 'A' }, 0.99)).toContain('B and C');
  });
});
