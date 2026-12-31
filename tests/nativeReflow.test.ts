import { describe, expect, it } from 'vitest';
import { reflowNative } from '../src/scenes/stage/nativeReflow';
import { stagePixelsPerMetre } from '../src/scenes/three/modelScale';
import { matchFiles, resultOf } from '../src/data/moveFile/catalogue';
import { divePlacement } from '../src/scenes/stage/divePlacement';
import type { PairBoundsX } from '../src/scenes/three/pairBounds';
import type { RingGeometry, Outcome } from '../src/scenes/stage/types';
import splash from '../moves/top_rope_splash.json';

const portrait: RingGeometry = {
  left: 8,
  right: 382,
  top: 495,
  bottom: 566,
  postLeft: -11,
  postRight: 401,
  postY: 355,
};
const landscape: RingGeometry = {
  left: 272,
  right: 572,
  top: 189,
  bottom: 236,
  postLeft: 260,
  postRight: 584,
  postY: 79,
};
const metre = stagePixelsPerMetre(1.6);
function pair(dir: 1 | -1) {
  const a = dir === 1 ? 124 : 266,
    b = dir === 1 ? 266 : 124;
  const origin = b - dir * 0.53 * metre;
  const fitX: PairBoundsX = [90, 340];
  const outcome: Outcome = 'land';
  const dive = (): ReturnType<typeof divePlacement> | undefined => undefined;
  return {
    dir,
    metre,
    floor: 540,
    origin,
    anchor: { attackerX: a, targetX: b },
    o: { attacker: { unitScale: 1.6, homeX: a }, target: { homeX: b, homeY: 540 }, move: { id: 'body_slam' }, outcome },
    legs: [{ from: a, to: origin - dir * 0.3 * metre, ms: 200 }],
    target: { from: b, to: origin + dir * 0.53 * metre, ms: 200 },
    fitX,
    dive: dive(),
  };
}
function rotate(p: ReturnType<typeof pair>) {
  const a = p.dir === 1 ? 344 : 500,
    b = p.dir === 1 ? 500 : 344;
  Object.assign(p.o.attacker, { unitScale: 1.03, homeX: a });
  Object.assign(p.o.target, { homeX: b, homeY: 219 });
}

describe('native match reflow reprojects the same authored contact and floor', () => {
  it.each([1, -1] satisfies (1 | -1)[])(
    'preserves pair-relative metre positions through viewport round trip, direction %s',
    (dir) => {
      const p = pair(dir);
      const old = {
        origin: p.origin,
        floor: p.floor,
        target: { ...p.target },
        leg: { ...p.legs[0] },
        fit: [...p.fitX],
        anchor: { ...p.anchor },
      };
      const worldContact = () => (p.origin + p.dir * 0.2 * p.metre - p.o.target.homeX) / p.metre;
      const contact = worldContact();
      rotate(p);
      expect(reflowNative(p, landscape)).toBe(true);
      expect(p.metre).toBe(stagePixelsPerMetre(1.03));
      expect(p.floor).toBe(219);
      expect(worldContact()).toBeCloseTo(contact, 8);
      expect(p.origin).toBeGreaterThan(landscape.left);
      expect(p.origin).toBeLessThan(landscape.right);
      expect(p.legs[0].ms).toBe(old.leg.ms);
      expect(reflowNative(p, landscape)).toBe(false);
      Object.assign(p.o.attacker, { unitScale: 1.6, homeX: old.anchor.attackerX });
      Object.assign(p.o.target, { homeX: old.anchor.targetX, homeY: old.floor });
      expect(reflowNative(p, portrait)).toBe(true);
      expect(p.origin).toBeCloseTo(old.origin, 8);
      expect(p.floor).toBe(old.floor);
      expect(p.target.from).toBeCloseTo(old.target.from, 8);
      expect(p.target.to).toBeCloseTo(old.target.to, 8);
      expect(p.legs[0].from).toBeCloseTo(old.leg.from, 8);
      expect(p.legs[0].to).toBeCloseTo(old.leg.to, 8);
      expect(p.fitX[0]).toBeCloseTo(old.fit[0], 8);
      expect(p.fitX[1]).toBeCloseTo(old.fit[1], 8);
    }
  );
  it.each([1, -1] satisfies (1 | -1)[])(
    'reanchors a resized authored dive to the real new pad, direction %s',
    (dir) => {
      const loaded = matchFiles.put(splash);
      if (!loaded.ok) throw Error(loaded.problems.join('; '));
      try {
        const result = resultOf(loaded.move, 'land');
        if (!result) throw Error('missing hit');
        const p = pair(dir);
        p.o.move.id = loaded.move.id;
        p.dive = divePlacement(loaded.move, result, portrait, dir, p.metre, p.o.target.homeX, 0.53, p.floor);
        p.origin = p.dive.origin;
        rotate(p);
        expect(reflowNative(p, landscape)).toBe(true);
        const expected = divePlacement(loaded.move, result, landscape, dir, p.metre, p.target.from, 0.53, p.floor);
        expect(p.dive?.postX).toBe(dir === 1 ? landscape.postLeft : landscape.postRight);
        expect(p.dive?.postY).toBe(landscape.postY);
        expect(p.dive?.at(0)[0]).toBeCloseTo(expected.at(0)[0], 8);
        expect(p.dive?.at(0)[1]).toBeCloseTo(expected.at(0)[1], 8);
        expect(p.dive?.at(5000)[0]).toBeCloseTo(0);
        expect(p.dive?.at(5000)[1]).toBeCloseTo(0);
      } finally {
        matchFiles.remove(loaded.move.id);
      }
    }
  );
});

it('reflows a staged clip into the new physical rope interior without repeating an unchanged resize', () => {
  const p = {
    ...pair(1),
    baseFloor: 540,
    floor: 535,
    entryFloor: { attacker: 540, defender: 540 },
    envelope: { x: [-1.8, 1.4] as const, z: [-0.8, 0.9] as const },
  };
  rotate(p);
  const actual: RingGeometry = { ...landscape, interiorAt: () => [220, 624] };
  expect(reflowNative(p, actual)).toBe(true);
  const occupied = p.envelope.x.map((x) => p.origin + x * p.metre);
  expect(Math.min(...occupied)).toBeGreaterThanOrEqual(220 - 1e-8);
  expect(Math.max(...occupied)).toBeLessThanOrEqual(624 + 1e-8);
  expect(p.entryFloor.attacker).toBe(219);
  expect(p.baseFloor).toBe(219);
  expect(reflowNative(p, actual)).toBe(false);
});
