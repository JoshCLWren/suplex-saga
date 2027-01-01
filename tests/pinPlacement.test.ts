import { describe, expect, it, vi } from 'vitest';
const walk = vi.hoisted(() => vi.fn());
vi.mock('../src/scenes/battle/timing', () => ({ walk }));
import { pinPlacement } from '../src/scenes/battle/pinPlacement';
import { faceReleasedPair, pinReleaseX, stepOffCover } from '../src/scenes/battle/pinRelease';

describe('model-derived pin cover composition', () => {
  const ring = { left: 20, right: 370 };
  it('keeps the attacker on the same mat line and the official within reach inside the ring', () => {
    const p = pinPlacement({ x: 195, y: 477 }, 1, 130, 163, ring);
    expect(p.coverX).toBeCloseTo(176.8);
    expect(p.coverY).toBe(477);
    expect(p.refX).toBeCloseTo(312.36);
    expect(p.refY).toBeCloseTo(467.22);
    expect(p.refSide).toBe(1);
  });
  it('mirrors cover direction and puts the nearby official on the open side at both edges', () => {
    const a = pinPlacement({ x: 100, y: 480 }, 1, 170, 130, ring);
    const b = pinPlacement({ x: 290, y: 480 }, -1, 170, 130, ring);
    expect(a.coverX + b.coverX).toBeCloseTo(390);
    expect(a.refX + b.refX).toBeCloseTo(390);
    expect(a.refSide).toBe(1);
    expect(b.refSide).toBe(-1);
  });
  it('does not put the counting origin outside a narrow ring even on unusually large models', () => {
    const p = pinPlacement({ x: 70, y: 100 }, 1, 270, 300, { left: 10, right: 140 });
    expect(p.refX).toBeGreaterThanOrEqual(10);
    expect(p.refX).toBeLessThanOrEqual(140);
    expect(p.refY).toBeLessThan(p.coverY);
  });
});

describe('ordinary nonterminal cover separation', () => {
  const ring = [20, 370] as const;
  it('steps off the exact kickout overlap without moving the grounded receiver', () => {
    const at = { x: 200, y: 500 };
    const cover = pinPlacement(at, 1, 130, 130, { left: 20, right: 370 });
    expect(at.x - cover.coverX).toBeCloseTo(18.2);
    const target = { x: at.x, height: 130 };
    const next = pinReleaseX({ x: cover.coverX, height: 130 }, target, ring);
    expect(next).toBeCloseTo(92.1);
    expect(target).toEqual({ x: 200, height: 130 });
  });
  it('selects the open side on either rope break and leaves room for a grounded body', () => {
    expect(pinReleaseX({ x: 41.8, height: 130 }, { x: 60, height: 130 }, ring)).toBeCloseTo(167.9);
    expect(pinReleaseX({ x: 348.2, height: 130 }, { x: 330, height: 130 }, ring)).toBeCloseTo(222.1);
  });
  it('uses available interior rather than leaving the ropes in an unusually narrow shot', () => {
    expect(pinReleaseX({ x: 50, height: 180 }, { x: 70, height: 150 }, [10, 140])).toBeCloseTo(89.6);
  });
});

it.each([
  ['kickout', 181.8, 200, 92.1, false],
  ['rope break', 41.8, 60, 167.9, true],
] as const)('awaits a real step off the cover before %s resolves', async (_outcome, cover, receiver, exit, flip) => {
  const a = {
    x: Number(cover),
    y: 500,
    flipX: true,
    setFlipX(value: boolean) {
      this.flipX = value;
    },
  };
  const target = { x: receiver, y: 500 };
  let finish = () => {};
  walk.mockImplementationOnce((_bout, _actor, x: number, y: number) => {
    expect(x).toBeCloseTo(exit);
    expect(y).toBe(500);
    return new Promise<void>((resolve) => {
      finish = () => {
        a.x = x;
        resolve();
      };
    });
  });
  const bout = { stage: { ring: { interiorAt: () => [20, 370] } }, ringBox: { left: 10, right: 380 } };
  const actor = (sprite: object) => ({ sprite, visibleHeight: 130, spatialContinuity: true });
  let arrived = false;
  const pending = Reflect.apply(stepOffCover, null, [bout, actor(a), actor(target)]).then(() => (arrived = true));
  expect(arrived).toBe(false);
  expect(a.x).toBe(cover);
  expect(target).toEqual({ x: receiver, y: 500 });
  finish();
  await pending;
  expect(arrived).toBe(true);
  expect(a.x).toBeCloseTo(exit);
  expect(a.flipX).toBe(flip);
  expect(target).toEqual({ x: receiver, y: 500 });
});

it.each([
  [100, 250, false, true],
  [250, 100, true, false],
] as const)(
  'turns both released wrestlers toward each other without moving their mat anchors',
  (aX, bX, aFlip, bFlip) => {
    const make = (x: number) => ({ x, y: 500, setFlipX: vi.fn() });
    const a = make(aX);
    const b = make(bX);
    const unit = (sprite: object) => ({ sprite, spatialContinuity: true });
    Reflect.apply(faceReleasedPair, undefined, [unit(a), unit(b)]);
    expect(a.setFlipX).toHaveBeenCalledWith(aFlip);
    expect(b.setFlipX).toHaveBeenCalledWith(bFlip);
    expect([a.x, b.x, a.y, b.y]).toEqual([aX, bX, 500, 500]);
  }
);
