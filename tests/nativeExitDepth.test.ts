import { expect, test } from 'vitest';
import { exitFloor, nativeExitDepth } from '../src/scenes/stage/nativeExitDepth';
import { groundedTravelFloor, nativeSettledFloor } from '../src/scenes/stage/groundedTravel';
import type { RingGeometry } from '../src/scenes/stage/types';
import type { Running } from '../src/scenes/stage/nativeRun';

const ring: RingGeometry = {
  left: 0,
  right: 500,
  top: 0,
  bottom: 400,
  postLeft: 0,
  postRight: 500,
  postY: 0,
  nativeDepth: { at: (y) => (y - 200) / 100, floor: (z) => 200 + z * 100, halfX: 2.5, halfZ: 2 },
  interiorAt: () => [0, 500],
};
test('preserve the perched receiver entry anchor, then separate final floor anchors at fixed scale', () => {
  const initial = { a: -0.238, b: 0.4219 },
    end = { a: -0.89, b: 0.8036 };
  const exit = nativeExitDepth(ring, 200, 100, initial, end)!;
  expect(exitFloor(exit, 200, 100, initial.b)).toBe(200);
  expect(exitFloor(exit, 200, 100, end.b) - exitFloor(exit, 200, 100, end.a)).toBeCloseTo(169.36);
  const m = { floor: 200, metre: 100, hips: { depth: end }, exitDepth: exit } as Running;
  expect(groundedTravelFloor(m, 'a')).toBeCloseTo(68.81);
  expect(groundedTravelFloor(m, 'b')).toBeCloseTo(238.17);
  // An ordinary clip which does not select this explicit path retains its original projection.
  expect(groundedTravelFloor({ ...m, exitDepth: undefined }, 'a')).toBe(200);
  // Doubling the view dimensions and shared metre only doubles projected offsets.
  const twice = {
    ...ring,
    right: 1000,
    bottom: 800,
    nativeDepth: { ...ring.nativeDepth!, at: (y: number) => (y - 400) / 200, floor: (z: number) => 400 + z * 200 },
    interiorAt: () => [0, 1000] as const,
  };
  expect(exitFloor({ ...exit, ring: twice }, 400, 200, end.a)).toBeCloseTo(2 * groundedTravelFloor(m, 'a'));
});
test('reject out-of-mat or unprojectable exit before placement rather than clamping two roots together', () => {
  expect(nativeExitDepth(ring, 390, 100, { a: 0, b: 0 }, { a: -0.5, b: 1 })).toBeUndefined();
  expect(nativeExitDepth(ring, 200, 100, { a: 0, b: 0 }, { a: NaN, b: 1 })).toBeUndefined();
  expect(
    nativeExitDepth({ ...ring, nativeDepth: undefined }, 200, 100, { a: 0, b: 0 }, { a: 0, b: 1 })
  ).toBeUndefined();
});

test('typed failed exit retains actual elevated receiver floor instead of common mat line', () => {
  const m = {
    continuous: true,
    floor: 200,
    metre: 100,
    hips: { depth: { a: 0, b: 0 } },
    scene: { file: { attackerEnds: 'standing', defenderEnds: 'on_top_rope' } },
  } as unknown as Running;
  expect(nativeSettledFloor(m, 'b', { stance: 'top', sprite: { y: 75 } })).toBe(75);
  expect(nativeSettledFloor(m, 'a', { stance: 'up', sprite: { y: 111 } })).toBe(200);
});
