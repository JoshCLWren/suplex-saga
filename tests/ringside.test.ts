import { describe, expect, it } from 'vitest';
import { canLeaveTheRing, countLimit, nextCount } from '../src/systems/ringside';

const match = { bgKey: 'arena_indie' as const };

describe('outside the ring', () => {
  it('counts by the venue, and hardcore does not count at all', () => {
    expect(countLimit({ bgKey: 'arena_stadium' })).toBe(10);
    expect(countLimit(match)).toBe(20);
    expect(countLimit({ bgKey: 'arena_warehouse' })).toBeNull();
    expect(countLimit({ bgKey: 'arena_stadium', isHardcore: true })).toBeNull();
  });

  it('is for one legal man a side, with ropes to go through', () => {
    expect(canLeaveTheRing(match, 1, 1)).toBe(true);
    expect(canLeaveTheRing(match, 2, 2)).toBe(false);
    expect(canLeaveTheRing({ ...match, isSteelCage: true }, 1, 1)).toBe(false);
    expect(canLeaveTheRing({ ...match, isRoyal: true }, 1, 1)).toBe(false);
  });

  it('gives a man several turns to get back before the last number', () => {
    let count = 0;
    let turns = 0;
    let out = false;
    while (!out) {
      ({ count, out } = nextCount(count, 10));
      turns += 1;
    }
    expect(count).toBe(10);
    expect(turns).toBe(4);
  });
});
