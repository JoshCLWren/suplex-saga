import { describe, expect, it } from 'vitest';
import { DOLL_FRAME_COUNT, isStanding, POSE } from '../src/systems/paperDoll';
import { idleFrame } from '../src/systems/breathing';

describe('breathing', () => {
  it('loops through frames that are on the sheet and count as standing', () => {
    for (let now = 0; now < 3000; now += 100) {
      const frame = idleFrame(now, 0, 0.1);
      expect(isStanding(frame)).toBe(true);
      expect(frame).toBeLessThan(DOLL_FRAME_COUNT);
    }
  });

  it('leaves a man who is doing something else alone', () => {
    expect(isStanding(POSE.IDLE)).toBe(true);
    expect([POSE.HURT, POSE.FLAT, POSE.CYCLE, POSE.RUN].some(isStanding)).toBe(false);
  });
});

describe('standing by', () => {
  const moving = (fresh: number) => {
    let n = 0;
    for (let now = 0; now < 20000; now += 50) if (idleFrame(now, 0, fresh) !== POSE.IDLE) n++;
    return n / 400;
  };

  it('moves more the more spent he is, and never stays dead still', () => {
    expect(moving(1)).toBeGreaterThan(0.2);
    expect(moving(0.5)).toBeGreaterThan(moving(1));
    expect(moving(0.2)).toBeGreaterThan(moving(0.5));
  });

  it('only ever shows standing frames', () => {
    for (const fresh of [1, 0.5, 0.1]) for (let now = 0; now < 8000; now += 70) expect(isStanding(idleFrame(now, 1.3, fresh))).toBe(true);
  });
});
