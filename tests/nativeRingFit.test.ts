import { describe, expect, it } from 'vitest';
import { fitNativeOrigin, fitNativePlacement, nativeUsesRingAnchors } from '../src/scenes/stage/nativeRingFit';
import { ringFloorDepth, ringProjection, sideRopeSpan, RING_MODEL } from '../src/scenes/three/ring3d';
import { readMove } from '../src/data/moveFile/check';
import { samplePairEnvelope } from '../src/scenes/three/pairBounds';
import type { RingGeometry } from '../src/scenes/stage/types';
import type { Capsule } from '../src/data/moveFile/clipping';
import snap from '../moves/snap_suplex.json';
import splash from '../moves/top_rope_splash.json';

const bgLeft = -113.1,
  bgTop = 143.85,
  bgW = 616.2,
  bgH = 462.15;
const ring: RingGeometry = {
  left: 8,
  right: 382,
  top: bgTop + bgH * 0.76,
  bottom: 566,
  postLeft: -30,
  postRight: 420,
  postY: 350,
  interiorAt: (y) => {
    const [l, r] = sideRopeSpan((y - bgTop) / bgH);
    return [bgLeft + l * bgW, bgLeft + r * bgW];
  },
  nativeDepth: {
    at: (y) => ringFloorDepth((y - bgTop) / bgH),
    floor: (z) => bgTop + bgH * ringProjection([0, 0, z])[1],
    halfX: RING_MODEL.postX,
    halfZ: RING_MODEL.postZ,
  },
};
const floor = 540.47024,
  metre = 102.422;
const snapEnvelope = { x: [-3.483, 1.188] as const, z: [-1.604, 0.528] as const };
const lariatEnvelope = { x: [-2.15, 2.633] as const, z: [-2.075, 1.476] as const };

describe('full selected-pair staging inside actual projected ring', () => {
  it('uses actual ropes, not viewport-clamped mat limits', () => {
    const [left, right] = ring.interiorAt!(floor);
    expect(left).toBeCloseTo(-50.87, 1);
    expect(right).toBeCloseTo(440.87, 1);
    expect(ring.nativeDepth!.at(floor)).toBeCloseTo(0.52257, 4);
    expect(ring.nativeDepth!.floor(ring.nativeDepth!.at(floor))).toBeCloseTo(floor, 4);
  });
  it.each([1, -1] as const)('fits asymmetric Snap Suplex near either rope without changing metre, dir %d', (dir) => {
    const preferred = dir === 1 ? 40 : 350;
    const [left, right] = ring.interiorAt!(floor);
    const fit = fitNativePlacement(preferred, floor, metre, dir, ring, snapEnvelope)!;
    expect(fit).toBeDefined();
    expect(fit.floor).toBeCloseTo(floor);
    const world = snapEnvelope.x.map((x) => fit.origin + dir * x * metre);
    expect(Math.min(...world)).toBeGreaterThanOrEqual(left - 1e-8);
    expect(Math.max(...world)).toBeLessThanOrEqual(right + 1e-8);
    expect(fit.origin).not.toBe(preferred);
  });
  it('moves the floor line only when needed to clear near and far ropes', () => {
    const at = ring.nativeDepth!.floor(1.2);
    const envelope = { x: [-1, 1] as const, z: [-0.8, 1.6] as const };
    const fit = fitNativePlacement(195, at, metre, 1, ring, envelope)!;
    expect(fit).toBeDefined();
    expect(fit.floor).toBeLessThan(at);
    const span = ring.interiorAt!(fit.floor);
    const ratio = (metre * 2 * RING_MODEL.postX) / (span[1] - span[0]);
    const z = ring.nativeDepth!.at(fit.floor);
    expect(z + envelope.z[1] * ratio).toBeLessThanOrEqual(RING_MODEL.postZ + 1e-5);
    expect(z + envelope.z[0] * ratio).toBeGreaterThanOrEqual(-RING_MODEL.postZ - 1e-5);
  });
  it('keeps legal wide attacks and rejects genuinely impossible physical width or depth', () => {
    expect(fitNativePlacement(195, floor, metre, 1, ring, lariatEnvelope)).toBeDefined();
    expect(fitNativePlacement(195, floor, metre, 1, ring, { x: [-5, 5], z: [-1, 1] })).toBeUndefined();
    expect(fitNativePlacement(195, floor, metre, 1, ring, { x: [-1, 1], z: [-3, 3] })).toBeUndefined();
    expect(fitNativeOrigin(0, 100, 1, [-100, 100], [-2, 2])).toBeUndefined();
  });
  it('preserves genuine ring-anchored clips', () => {
    const a = readMove(snap),
      b = readMove(splash);
    if (!a.ok || !b.ok) throw Error('fixtures');
    expect(nativeUsesRingAnchors(a.move, a.move.results[0])).toBe(false);
    expect(nativeUsesRingAnchors(b.move, b.move.results[0])).toBe(true);
  });
  it('sweeps interpolated poses, exact keys, and includes projected depth', () => {
    const seen: number[] = [];
    const cap: Capsule = { who: 'attacker', part: 'head', start: [0, 0, 0], end: [0, 0, 0], radius: 0.1 };
    const result = samplePairEnvelope(100, [13, 77], (ms) => {
      seen.push(ms);
      return [
        {
          ...cap,
          start: [ms === 77 ? 3 : 0, ms === 77 ? 2.8 : 0, ms === 13 ? 2 : 0],
          end: [ms === 77 ? 3 : 0, ms === 77 ? 2.8 : 0, ms === 13 ? 2 : 0],
        },
      ];
    })!;
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen).toContain(13);
    expect(seen).toContain(77);
    expect(seen).toContain(100);
    expect(result.x[1]).toBeGreaterThan(2.8);
    expect(result.z[1]).toBeGreaterThan(1.9);
    expect(result.y?.[1]).toBeCloseTo(3.02);
    expect(result.y?.[0]).toBeCloseTo(-0.22);
  });
});
