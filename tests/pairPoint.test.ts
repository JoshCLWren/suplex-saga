import { describe, expect, it } from 'vitest';
import { pairPoint } from '../src/systems/pairArt';

describe('a point of a painted picture on screen', () => {
  const anchor = { x: 400, y: 700 };

  it('keeps its distance from the anchor, scaled', () => {
    expect(pairPoint({ x: 500, y: 300 }, anchor, 0.5, false, 200, 600)).toEqual({ x: 250, y: 400 });
  });

  it('is mirrored about the anchor when the picture is flipped', () => {
    expect(pairPoint({ x: 500, y: 300 }, anchor, 0.5, true, 200, 600)).toEqual({ x: 150, y: 400 });
  });
});
