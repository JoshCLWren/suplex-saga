import { describe, expect, it } from 'vitest';
import { MOVES } from '../src/data/moves';
import { fitInRing } from '../src/scenes/stage/plan';
import type { RingGeometry } from '../src/scenes/stage/types';

const UNIT = 100; // one man's height on screen
/** A ring a little over seven men wide, and the margin fitInRing keeps off each rope. */
const RING: RingGeometry = { left: 50, right: 800, top: 300, bottom: 400, postLeft: 30, postRight: 820, postY: 200 };
const PAD = 0.42 * UNIT;

describe('a move lands inside the ropes (#236)', () => {
  // Spots a key pins to a rope or a post are meant to be there; everything else is measured from the start spot.
  const moves = [...MOVES.values()].map((move) => {
    const xs = move.keys.slice(1).flatMap((k) => [k.a, k.d].filter((b) => !b.at).map((b) => b.x));
    return { id: move.id, keys: move.keys, xs: [0, ...xs] };
  });

  it('has every move narrow enough for the ring, so the check below covers them all', () => {
    const tooWide = moves.filter(
      ({ xs }) => (Math.max(...xs) - Math.min(...xs)) * UNIT > RING.right - RING.left - 2 * PAD
    );
    expect(tooWide.map((m) => m.id)).toEqual([]);
  });

  it('keeps both men between the side ropes wherever the move starts, facing either way', () => {
    const through: string[] = [];
    for (const { id, keys, xs } of moves) {
      for (const dir of [1, -1]) {
        for (let start = RING.left; start <= RING.right; start += 25) {
          const x = fitInRing(RING, keys, start, dir, UNIT);
          const out = xs.some((bx) => {
            const at = x + dir * bx * UNIT;
            return at < RING.left + PAD - 0.001 || at > RING.right - PAD + 0.001;
          });
          if (out) through.push(`${id} from ${start} facing ${dir}`);
        }
      }
    }
    expect(through).toEqual([]);
  });
});
