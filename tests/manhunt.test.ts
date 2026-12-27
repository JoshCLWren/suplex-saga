import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultSave, gameState } from '../src/systems/gameState';
import { CHASE_ROOMS, chaseStep, settleManhunt, startManhunt } from '../src/systems/manhunt';

const memStore = new Map<string, string>();
const mockStorage = {
  getItem: (k: string) => memStore.get(k) ?? null,
  setItem: (k: string, v: string) => memStore.set(k, v),
  removeItem: (k: string) => memStore.delete(k),
  clear: () => memStore.clear(),
};
(globalThis as any).localStorage = mockStorage;
(globalThis as any).window = { localStorage: mockStorage };

const METRICS = { totalTurns: 4, totalMoves: 6, crowdHype: 50, remainingHpRatio: 0.9, participatedIds: ['rocco'] };

describe('the chase after a jailbreak', () => {
  beforeEach(() => {
    memStore.clear();
    gameState.data = createDefaultSave('rocco', 'IRON VANGUARD');
    gameState.data.draftCompleted = true;
  });

  const riot = () => gameState.createJailbreakRiot(gameState.data.jailedWrestlerIds[0], false);

  it('starts when you win a riot from your own cell', () => {
    gameState.imprisonPlayer('Brawl');
    gameState.applyMatchVictory(riot(), METRICS);
    expect(gameState.data.inJail).toBe(false);
    expect(gameState.data.manhunt).toBe(true);
    expect(settleManhunt(gameState.data, 'jail')).toBeNull();
    expect(settleManhunt(gameState.data, 'streets')).toBeNull();
    expect(gameState.data.manhunt).toBe(true);
  });

  it('starts when you bust another man out', () => {
    gameState.applyMatchVictory(riot(), METRICS);
    expect(gameState.data.manhunt).toBe(true);
  });

  it('does not start when the riot fails, or when the cops let you fight your way out', () => {
    gameState.applyMatchDefeat(riot());
    expect(gameState.data.manhunt).toBeFalsy();
    gameState.data = createDefaultSave('rocco', 'IRON VANGUARD');
    gameState.imprisonPlayer('Brawl');
    gameState.applyMatchVictory(gameState.createCopWrestlerMatch(), METRICS);
    expect(gameState.data.inJail).toBe(false);
    expect(gameState.data.manhunt).toBeFalsy();
  });

  it('waits outside while you are in another building, and ends at your gym', () => {
    startManhunt(gameState.data);
    gameState.data.wantedLevel = 1;
    for (const room of ['arena', 'bank', 'grocery'] as const) {
      expect(CHASE_ROOMS).not.toContain(room);
      expect(settleManhunt(gameState.data, room)).toBeNull();
    }
    expect(settleManhunt(gameState.data, 'dojo')).toBe('home');
    expect(gameState.data.manhunt).toBe(false);
    expect(settleManhunt(gameState.data, 'dojo')).toBeNull();
  });

  it('ends when you are locked up again or your warrant is paid', () => {
    startManhunt(gameState.data);
    gameState.data.wantedLevel = 2;
    gameState.imprisonPlayer('Caught after a jailbreak');
    expect(settleManhunt(gameState.data, 'jail')).toBe('off');

    gameState.data = createDefaultSave('rocco', 'IRON VANGUARD');
    startManhunt(gameState.data);
    gameState.data.wantedLevel = 0;
    expect(settleManhunt(gameState.data, 'streets')).toBe('off');
    expect(gameState.data.manhunt).toBe(false);
  });

  it('runs a cop at you and catches you only within reach', () => {
    const far = chaseStep({ x: 0, y: 0 }, { x: 300, y: 400 }, 50, 44);
    expect(far).toEqual({ x: 30, y: 40, caught: false });
    expect(chaseStep({ x: 0, y: 0 }, { x: 0, y: 90 }, 50, 44).caught).toBe(true);
    expect(chaseStep({ x: 5, y: 5 }, { x: 5, y: 5 }, 50, 44)).toEqual({ x: 5, y: 5, caught: true });
  });
});
