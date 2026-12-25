import { describe, expect, it } from 'vitest';
import { breathFrame, DOLL_FRAME_COUNT, isStanding, POSE } from '../src/systems/paperDoll';

describe('breathing', () => {
  it('loops through frames that are on the sheet and count as standing', () => {
    for (let now = 0; now < 3000; now += 100) {
      const frame = breathFrame(now, 0);
      expect(isStanding(frame)).toBe(true);
      expect(frame).toBeLessThan(DOLL_FRAME_COUNT);
    }
  });

  it('leaves a man who is doing something else alone', () => {
    expect(isStanding(POSE.IDLE)).toBe(true);
    expect([POSE.HURT, POSE.FLAT, POSE.CYCLE, POSE.RUN].some(isStanding)).toBe(false);
  });
});
