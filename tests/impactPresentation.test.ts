import { describe, expect, test } from 'vitest';
import { advancePresentation, presentationAt } from '../src/data/moveFile/presentationClock';
import { damageImpact } from '../src/systems/impact';
import { nextFileClipTime } from '../src/scenes/stage/frameClock';
import { fireImpact } from '../src/scenes/stage/impactCue';
import type { Outcome } from '../src/scenes/stage/types';

describe('authored impact presentation', () => {
  test('acceleration/deceleration does not move event or change overall authored duration', () => {
    const event = 600;
    expect(presentationAt(event, event, 1)).toBe(event);
    expect(presentationAt(0, event, 1)).toBe(0);
    expect(presentationAt(900, event, 1)).toBe(900);
    const speed = (clip: number) => advancePresentation(clip, 900, 8, event, 1) - clip;
    expect(speed(500)).toBeLessThan(speed(585));
    expect(speed(585)).toBeGreaterThan(8);
    expect(speed(605)).toBeLessThan(8);
    expect(speed(850)).toBeCloseTo(8, 7);
    let last = 0;
    for (let i = 1; i <= 900; i++) {
      const next = presentationAt(i, event, 1);
      expect(next).toBeGreaterThan(last);
      last = next;
    }
  });
  test('presentation inverse is stable across frame partitions and seeks', () => {
    const direct = advancePresentation(400, 900, 120, 600, 0.7);
    let clip = 400;
    for (let i = 0; i < 12; i++) clip = advancePresentation(clip, 900, 10, 600, 0.7);
    expect(clip).toBeCloseTo(direct, 7);
    expect(advancePresentation(400, 900, 120, 600, 0.7)).toBe(direct);
    expect(advancePresentation(400, 900, 120, 600, 0)).toBe(520);
  });
  test('ordinary 16ms ticks show the authored impact exactly once even after a repeated frame or rewind', () => {
    const clock = { clip: 0, impact: 127, landed: false };
    const cues: number[] = [];
    for (let i = 0; i < 30; i++) {
      clock.clip = nextFileClipTime(clock.clip, 440, 16, [0, 127, 440], 127, clock.landed, 0.8);
      fireImpact(clock, 'land', 'slam', () => cues.push(clock.clip));
      if (clock.landed) fireImpact(clock, 'land', 'slam', () => cues.push(clock.clip));
    }
    clock.clip = 80;
    fireImpact(clock, 'land', 'slam', () => cues.push(clock.clip));
    clock.clip = 145;
    fireImpact(clock, 'land', 'slam', () => cues.push(clock.clip));
    expect(cues).toEqual([127]);
    expect(nextFileClipTime(0, 20, 16, [0, 20], 0, false, 0.7)).toBe(0);
  });
  test.each<Outcome>(['dodge', 'block'])('no damage callback on %s, precise named cue preserved', (outcome) => {
    const clock = { clip: 0, impact: 95, landed: false },
      land: number[] = [],
      whiff: number[] = [];
    for (let i = 0; i < 20; i++) {
      clock.clip = nextFileClipTime(clock.clip, 200, 16, [0, 95, 200], 95, clock.landed);
      fireImpact(
        clock,
        outcome,
        'whoosh',
        () => land.push(clock.clip),
        () => whiff.push(clock.clip)
      );
    }
    expect(land).toEqual([]);
    expect(whiff).toEqual([95]);
  });
  test('actual damage maps to restrained effects independent of nominal power, with safe caps and reduced motion', () => {
    const none = damageImpact('slam', 0),
      light = damageImpact('hit', 5),
      heavy = damageImpact('slam', 45);
    expect(none).toEqual({ freezeMs: 0, shakeMs: 0, shake: 0, sparks: 0, emphasis: 0 });
    for (const k of ['freezeMs', 'shakeMs', 'shake', 'sparks', 'emphasis'] as const)
      expect(heavy[k]).toBeGreaterThan(light[k]);
    expect(damageImpact('slam', 999)).toEqual(damageImpact('slam', 50));
    expect(damageImpact('slam', 50, true)).toEqual(none);
  });
});
