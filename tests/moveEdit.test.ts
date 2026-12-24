import { describe, expect, it } from 'vitest';
import { sampleMove, type BodyKey, type MoveKey } from '../src/data/moves/format';
import { addPiece, carryLater, copyBends, copyLayers, offsetOf, pastePose, pinPoint, removePiece, retime, setJoint, setPose, sharePieces, turnPinned } from '../tools/move-editor/edit';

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

describe('bending a limb', () => {
  const ring = { nearRope: 0, farRope: 0, post: 0, postY: 0 };

  it('cuts it on every step in that pose, and swings it between them', () => {
    const keys = [key(0), key(100), key(200, { ...body(), p: 'kneel' })];
    addPiece(keys, 0, 'a', [[1, 1], [9, 1], [9, 9]], [1, 1]);
    expect(keys.map((k) => k.a.pieces?.length)).toEqual([1, 1, undefined]);
    keys[1].a.pieces![0].r = 90;
    expect(sampleMove(keys, 50, ring).a.pieces![0].r).toBeGreaterThan(0);
    expect(sampleMove(keys, 50, ring).a.pieces![0].r).toBeLessThan(90);
    expect(sampleMove(keys, 100, ring).a.pieces![0].r).toBe(90);
  });

  it('swings in from the painted pose when the step before has no piece', () => {
    const keys = [key(0), key(100)];
    keys[1].a.pieces = [{ loop: [[1, 1]], joint: [1, 1], r: 40, x: 0, y: 0, layer: 'front' }];
    keys[0].e = keys[1].e = 'steady';
    expect(sampleMove(keys, 50, ring).a.pieces![0].r).toBe(20);
  });

  it('holds a bend on the other steps, and copying layers leaves bends alone', () => {
    const keys = [key(0), key(100)];
    addPiece(keys, 0, 'a', [[1, 1]], [1, 1]);
    keys[0].a.pieces![0].r = 30;
    copyLayers(keys, 0, 'a');
    expect(keys[1].a.pieces![0].r).toBe(0);
    expect(copyBends(keys, 0, 'a')).toBe(2);
    expect(keys[1].a.pieces![0].r).toBe(30);
  });

  it('keeps it one limb when the joint moves, and deletes it everywhere', () => {
    const keys = [key(0), key(100)];
    addPiece(keys, 0, 'a', [[1, 1]], [1, 1]);
    setJoint(keys, 1, 'a', 0, [5, 5]);
    expect(keys[0].a.pieces![0].joint).toEqual([5, 5]);
    removePiece(keys, 0, 'a', 0);
    expect(keys[1].a).toEqual(body());
  });

  it('gives a step back its limbs when it takes that pose', () => {
    const keys = [key(0), key(100)];
    addPiece(keys, 0, 'a', [[1, 1]], [1, 1]);
    keys[0].a.pieces![0].r = 30;
    setPose(keys[1].a, 'kneel');
    expect(keys[1].a.pieces).toBeUndefined();
    setPose(keys[1].a, 'stand');
    sharePieces(keys, 1, 'a');
    expect(keys[1].a.pieces![0].r).toBe(0);
  });
});
