import { describe, expect, it } from 'vitest';
import { RIVAL } from '../src/scenes/battle/tuning';
import { followChance } from '../src/systems/floorFight';

describe('a rival following a man out to the floor (#216)', () => {
  it('follows more often than not', () => {
    expect(followChance(['Technician'], false)).toBeGreaterThan(0.5);
  });

  it('follows most when he is an aggressive sort', () => {
    for (const style of ['Brawler', 'Hardcore', 'Dirty Heel'] as const) {
      expect(followChance(['Technician', style], false)).toBe(RIVAL.followAggressive);
    }
    expect(RIVAL.followAggressive).toBeGreaterThan(RIVAL.followOutside);
  });

  it('nearly always comes when the man outside waits for him', () => {
    expect(followChance(['Technician'], true)).toBe(RIVAL.followCalledOut);
    expect(RIVAL.followCalledOut).toBeGreaterThan(RIVAL.followAggressive);
  });
});
