import { describe, expect, it } from 'vitest';
import type { BodyKey, MoveKey } from '../src/data/moves/format';
import { carryLater, copyLayers, offsetOf, pastePose, pinPoint, retime, setPose, turnPinned } from '../tools/move-editor/edit';

const body = (x = 0, y = 0, r = 0): BodyKey => ({ p: 'stand', x, y, r, f: 1 });
const key = (t: number, a = body()): MoveKey => ({ t, a, d: body(), e: 'smooth' });

describe('pinning a spot on a man', () => {
  // a spot half a body below the middle he turns about: his feet
  const pin = { lx: 0, ly: 0.5 };
  const spot = (b: BodyKey, flip: 1 | -1) => {
    const [ox, oy] = offsetOf(pin, b.r, flip);
    return [b.x + ox, b.y + 0.5 - oy];
  };

  it.each([1, -1] as const)('keeps it still while he tilts (flip %i)', (flip) => {
    const b = body(0.3, 0.2, 10);
    const was = spot(b, flip);
    turnPinned(b, pin, 70, flip);
    expect(b.r).toBe(70);
    expect(spot(b, flip)[0]).toBeCloseTo(was[0]);
    expect(spot(b, flip)[1]).toBeCloseTo(was[1]);
  });

  it('reads back the spot that was tapped', () => {
    const b = body(1, 0.25, 35);
    const [ox, oy] = offsetOf({ lx: 0.2, ly: -0.1 }, b.r, -1);
    const found = pinPoint(b, b.x + ox, b.y + 0.5 - oy, -1);
    expect(found.lx).toBeCloseTo(0.2);
    expect(found.ly).toBeCloseTo(-0.1);
  });
});

describe('changing several steps', () => {
  it('carries a change to the steps after, for that man only', () => {
    const keys = [key(0), key(100), key(200, body(1, 0, 0))];
    keys[1].a.x = 0.5;
    carryLater(keys, 1, 'a', body());
    expect(keys.map((k) => k.a.x)).toEqual([0, 0.5, 1.5]);
    expect(keys.map((k) => k.d.x)).toEqual([0, 0, 0]);
  });

  it('retimes a step, moving the later ones with it and never crossing the one before', () => {
    const keys = [key(0), key(100), key(300)];
    retime(keys, 1, 154);
    expect(keys.map((k) => k.t)).toEqual([0, 150, 350]);
    retime(keys, 1, -90);
    expect(keys.map((k) => k.t)).toEqual([0, 10, 210]);
  });

  it('keeps layers to their step until they are copied to steps in the same pose', () => {
    const keys = [key(0), key(100), key(200, { ...body(), p: 'kneel' })];
    Object.assign(keys[0].a, { tuck: true, cut: [[[1, 1]]] });
    expect(keys[1].a.tuck).toBeUndefined();
    expect(copyLayers(keys, 0, 'a')).toBe(2);
    expect(keys[1].a).toEqual(keys[0].a);
    expect(keys[2].a.tuck).toBeUndefined();
    setPose(keys[1].a, 'kneel');
    expect(keys[1].a).toEqual({ ...body(), p: 'kneel' });
  });

  it('pastes a copied pose without keeping what the new step had', () => {
    const target: BodyKey = { ...body(), tuck: true, arc: 0.2 };
    pastePose(target, { p: 'kneel', x: 1, y: 2, r: 3, f: -1 });
    expect(target).toEqual({ p: 'kneel', x: 1, y: 2, r: 3, f: -1, arc: 0.2 });
  });
});
