import { describe, expect, it } from 'vitest';
import { MANAGER_PLAY, managerPlay } from '../src/systems/managerPlay';

const now = { turn: MANAGER_PLAY.fromTurn, staminaRatio: 0.3, knuxSpent: false, refereed: true, floored: false };

describe('what a manager does at ringside', () => {
  it('waits for the match to get going', () => {
    expect(managerPlay('viper_vance', { ...now, turn: 1 }, 0)).toBeNull();
    expect(managerPlay('viper_vance', now, 0)).toBe('knux');
  });

  it('never passes a second pair of knuckles, or distracts a referee who is not there', () => {
    expect(managerPlay('viper_vance', { ...now, knuxSpent: true, refereed: false }, 0)).toBe('pep');
    expect(managerPlay('viper_vance', { ...now, knuxSpent: true, refereed: false, staminaRatio: 1 }, 0)).toBeNull();
  });

  it('lets a shady one kick the other man when both are on the floor', () => {
    const floored = { ...now, floored: true };
    for (const id of ['eddie_vane', 'viper_vance', 'glamour_gus']) expect(managerPlay(id, floored, 0)).toBe('trip');
    expect(managerPlay('viper_vance', floored, 0.99)).toBeNull();
    expect(managerPlay('viper_vance', { ...floored, turn: 1 }, 0)).toBeNull();
    for (let roll = 0; roll < 1; roll += 0.01) expect(managerPlay('coach_kowal', floored, roll)).toBeNull();
  });

  it('keeps the honest coach away from the knuckles', () => {
    for (let roll = 0; roll < 1; roll += 0.01) expect(managerPlay('coach_kowal', now, roll)).not.toBe('knux');
  });
});
