import { describe, expect, it } from 'vitest';
import { SIGN_NUDGE, signBelowHud, stackSigns, signBetweenBars } from '../src/scenes/dojo/signs';

describe('room signs and the top bar', () => {
  it('stays put when the bar does not reach it', () => {
    expect(signBelowHud(200, 24, 90)).toBe(200);
  });

  it('drops until it is wholly below the bar', () => {
    const y = signBelowHud(88, 24, 90) as number;
    expect(y - 12).toBeGreaterThanOrEqual(90);
    expect(y - 88).toBeLessThanOrEqual(SIGN_NUDGE);
  });

  it('is put away when its place is far under the bar', () => {
    expect(signBelowHud(88, 24, 200)).toBeNull();
  });
});

describe('room signs that would overlap', () => {
  it('leaves signs that do not touch where they are', () => {
    const ys = stackSigns([
      { x: 100, y: 100, width: 80, height: 24 },
      { x: 400, y: 100, width: 80, height: 24 },
    ]);
    expect(ys).toEqual([100, 100]);
  });

  it('pushes the lower sign down until both are readable', () => {
    const ys = stackSigns([
      { x: 100, y: 100, width: 180, height: 24 },
      { x: 140, y: 108, width: 150, height: 24 },
    ]);
    expect(ys[0]).toBe(100);
    expect(ys[1] as number).toBeGreaterThanOrEqual(100 + 12 + 6 + 12);
  });

  it('keeps a hidden sign hidden', () => {
    const ys = stackSigns([null, { x: 100, y: 100, width: 80, height: 24 }]);
    expect(ys[0]).toBeNull();
    expect(ys[1]).toBe(100);
  });

  it('stacks a chain of signs without leaving any pair overlapping', () => {
    const boxes = [
      { x: 100, y: 100, width: 180, height: 24 },
      { x: 100, y: 105, width: 180, height: 24 },
      { x: 100, y: 110, width: 180, height: 24 },
    ];
    const ys = stackSigns(boxes) as number[];
    for (let i = 0; i < ys.length; i++) {
      for (let j = i + 1; j < ys.length; j++) {
        expect(Math.abs(ys[i] - ys[j])).toBeGreaterThanOrEqual(24 + 6);
      }
    }
  });
});

it('moves the room exit above the phone controls, without covering the top bar', () => {
  // Room 640 high, exit at y614, 24 high. Bottom 130 occupied by touch controls.
  expect(signBelowHud(614, 24, 100)).toBe(614);
  const y = signBetweenBars(614, 24, 100, 510);
  expect(y).toBe(492);
  expect(signBetweenBars(614, 24, 500, 510)).toBeNull();
  expect(signBetweenBars(614, 24, 100, Infinity)).toBe(614);
});
