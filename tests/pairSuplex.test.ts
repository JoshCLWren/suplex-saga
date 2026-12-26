import { describe, expect, it } from 'vitest';
import suplex from '../src/data/moves/suplexPair.json';
import { PAIR_KEYS, pairPicture } from '../src/systems/pairArt';

const BUILDS = ['lean', 'average', 'heavyweight', 'giant'];

describe('painted vertical suplex', () => {
  it('has all eight pictures placed for every pairing of builds', () => {
    for (const a of BUILDS) {
      for (const b of BUILDS) expect(suplex.pairs[`${a}_${b}` as keyof typeof suplex.pairs]).toHaveLength(8);
    }
  });

  it('walks in first, then runs through the pictures to the slam', () => {
    expect(pairPicture(0)).toBe(-1);
    const slam = PAIR_KEYS.find((k) => k.fx === 'slam')!;
    expect(pairPicture(slam.t)).toBe(6);
    expect(pairPicture(PAIR_KEYS[PAIR_KEYS.length - 1].t)).toBe(7);
  });
});
