import { describe, expect, it } from 'vitest';
import { INITIAL_REFEREE_WATCH, refereeWatchSpot, watchPair } from '../src/scenes/stage/refereeWatch';
import type { RingGeometry } from '../src/scenes/stage/types';

const ring: RingGeometry = {
  left: 0,
  right: 500,
  top: 300,
  bottom: 500,
  postLeft: 10,
  postRight: 490,
  postY: 300,
  interiorAt: () => [45, 455],
};

describe('ordinary gym referee observation', () => {
  it('starts off centre, facing into the match', () => {
    const spot = refereeWatchSpot(ring, 160, INITIAL_REFEREE_WATCH);
    expect(spot.x).toBeLessThan(250);
    expect(spot.faceLeft).toBe(false);
    expect(spot.y).toBe(312);
  });

  it('follows the exchange from changing sides rather than blocking the pair', () => {
    const right = refereeWatchSpot(ring, 160, watchPair(ring, 160, 340));
    const left = refereeWatchSpot(ring, 160, watchPair(ring, 340, 160));
    expect(right.x).toBeGreaterThan(250);
    expect(right.faceLeft).toBe(true);
    expect(left.x).toBeLessThan(250);
    expect(left.faceLeft).toBe(false);
  });

  it('checks a downed wrestler from a slightly closer but in-bounds far-side position', () => {
    const watch = watchPair(ring, 260, 475, true);
    const spot = refereeWatchSpot(ring, 160, watch);
    expect(watch.checking).toBe(true);
    expect(spot.x).toBeLessThan(455);
    expect(spot.x).toBeGreaterThan(45);
    expect(spot.y).toBe(328);
    expect(spot.faceLeft).toBe(false);
  });

  it('stores focus relative to the ring so the observation survives reflow', () => {
    const watch = watchPair(ring, 160, 340);
    const altered = { ...ring, left: 100, right: 350, top: 120, bottom: 220, interiorAt: () => [120, 330] as const };
    const before = refereeWatchSpot(ring, 160, watch);
    const after = refereeWatchSpot(altered, 80, watch);
    expect(after.x).toBeCloseTo(100 + before.x / 2);
    expect(after.y).toBe(126);
  });
});
