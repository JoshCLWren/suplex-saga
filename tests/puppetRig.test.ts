import { describe, expect, it } from 'vitest';
import { add, length, reach, rotate, sub, type Vec } from '../tools/puppet/rig';

const upper: Vec = [4, 100];
const lower: Vec = [-2, 90];
const end = (root: Vec, [a, b]: [number, number]): Vec => add(add(root, rotate(upper, a)), rotate(lower, b));

describe('dragging a hand or foot', () => {
  it('lands on the finger when it is within reach, bending either way', () => {
    for (const bend of [1, -1] as const) {
      for (const target of [[60, 80], [-90, 20], [10, -120], [0, 150]] as Vec[]) {
        expect(length(sub(end([5, 5], reach([5, 5], target, upper, lower, bend)), target))).toBeLessThan(0.1);
      }
    }
  });

  it('points straight at it when it is too far', () => {
    const hand = end([0, 0], reach([0, 0], [1000, 0], upper, lower, 1));
    expect(hand[0]).toBeCloseTo(length(upper) + length(lower), 0);
    expect(Math.abs(hand[1])).toBeLessThan(3);
  });
});
