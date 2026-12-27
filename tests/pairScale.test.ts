import { afterEach, describe, expect, it } from 'vitest';
import { PAIR_MOVES, pairScale } from '../src/systems/pairArt';

const base = Object.values(PAIR_MOVES)[0];

describe('pairScale', () => {
  afterEach(() => {
    delete PAIR_MOVES.test_move;
  });

  it('scales only the last picture of a painted pair', () => {
    PAIR_MOVES.test_move = { art: 'x', data: { ...base.data, small: 1.7 } };
    expect([0, 3, 6].map((k) => pairScale('test_move', k))).toEqual([1, 1, 1]);
    expect(pairScale('test_move', 7)).toBe(1.7);
  });

  it('scales each picture of a 3D-made move by its own amount', () => {
    PAIR_MOVES.test_move = { art: 'x', data: { ...base.data, small: [1, 1, 1, 1, 1.08, 1.48, 1.7, 1.7] } };
    expect(pairScale('test_move', 0)).toBe(1);
    expect(pairScale('test_move', 5)).toBe(1.48);
    expect(pairScale('test_move', 7)).toBe(1.7);
  });
});
