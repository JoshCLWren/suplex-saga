import { describe, expect, it } from 'vitest';
import { newTargets } from '../src/systems/battleRoyal';

const men = [
  { uid: 'a', x: 0, y: 0 },
  { uid: 'b', x: 10, y: 0 },
  { uid: 'c', x: 50, y: 0 },
  { uid: 'd', x: 60, y: 0 },
  { uid: 'e', x: 90, y: 0 },
];
const pairs = new Map([['a', 'b'], ['b', 'a'], ['c', 'd'], ['d', 'c']]);

describe('who walks to whom in a battle royal', () => {
  it('moves nobody while everybody has someone, and one man is left over', () => {
    expect(newTargets(pairs, men)).toEqual([]);
  });

  it('sends one man with nobody to fight over to the nearest other one', () => {
    const without = men.filter((m) => m.uid !== 'd');
    expect(newTargets(pairs, without)).toEqual([{ walker: 'e', target: 'c' }]);
  });

  it('leaves the other pairs alone', () => {
    const without = men.filter((m) => m.uid !== 'b' && m.uid !== 'd');
    const moves = newTargets(pairs, without);
    expect(moves).toEqual([{ walker: 'c', target: 'a' }]);
  });
});
