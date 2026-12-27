import { describe, expect, it } from 'vitest';
import { MOVES } from '../src/data/moves';
import { floorUnder } from '../src/scenes/stage/fall';

const CORNER = 200;
const MAT = 260;
const superplex = MOVES.get('superplex')!.keys;
const slam = superplex.find((k) => k.fx === 'slam')!.t;

describe('landing a move off the top rope', () => {
  it('keeps the superplex up on the corner while they fight for it', () => {
    const hit = superplex.find((k) => k.fx === 'hit')!.t;
    for (const ms of [0, hit]) expect(floorUnder(superplex, ms, CORNER, MAT)).toBe(CORNER);
  });

  it('drops both men to the mat by the time they land', () => {
    expect(floorUnder(superplex, slam, CORNER, MAT)).toBe(MAT);
    expect(floorUnder(superplex, superplex[superplex.length - 1].t, CORNER, MAT)).toBe(MAT);
  });

  it('only ever falls', () => {
    let was = CORNER;
    for (let ms = 0; ms <= slam; ms += 16) {
      const now = floorUnder(superplex, ms, CORNER, MAT);
      expect(now).toBeGreaterThanOrEqual(was);
      was = now;
    }
  });

  it('leaves a shove off the top as it was', () => {
    const shove = MOVES.get('shove_him_off')!.keys;
    expect(floorUnder(shove, shove[shove.length - 1].t, CORNER, MAT)).toBe(CORNER);
  });
});
