import { describe, expect, it } from 'vitest';
import { PAIR_MOVES, pairKeys, pairPicture } from '../src/systems/pairArt';

const BUILDS = ['lean', 'average', 'heavyweight', 'giant'];

describe.each(Object.keys(PAIR_MOVES))('painted %s', (move) => {
  it('has all eight pictures placed for every pairing of builds', () => {
    const { pairs } = PAIR_MOVES[move].data;
    for (const a of BUILDS) {
      for (const b of BUILDS) expect(pairs[`${a}_${b}` as keyof typeof pairs]).toHaveLength(8);
    }
  });

  it('walks in first, then runs through the pictures to the slam', () => {
    const keys = pairKeys(move);
    expect(pairPicture(move, 0)).toBe(-1);
    expect(pairPicture(move, keys.find((k) => k.fx === 'slam')!.t)).toBe(6);
    expect(pairPicture(move, keys[keys.length - 1].t)).toBe(7);
  });
});
