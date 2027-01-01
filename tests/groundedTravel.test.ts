import { describe, expect, it } from 'vitest';
import { groundedEgressFits, projectTravelFloor } from '../src/scenes/stage/groundedTravel';
import type { RingGeometry } from '../src/scenes/stage/types';
import type { PairEnvelope } from '../src/scenes/three/pairBounds';
import { groundedDragFile } from '../src/scenes/battle/groundedDragFile';
import { readMove } from '../src/data/moveFile/check';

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
const envelope = (x: readonly [number, number], z: readonly [number, number]): PairEnvelope => ({ x, z });
const frame = (ms: number, target: PairEnvelope, actor: PairEnvelope) => ({
  ms,
  target,
  actor,
  pair: envelope(
    [Math.min(target.x[0], actor.x[0]), Math.max(target.x[1], actor.x[1])],
    [Math.min(target.z[0], actor.z[0]), Math.max(target.z[1], actor.z[1])]
  ),
});

describe('explicit grounded egress', () => {
  for (const direction of [-1, 1] as const) {
    it(`withdraws existing receiver overlap without enabling new rope contact, direction ${direction}`, () => {
      const origin = direction === 1 ? 55 : 445;
      const a = frame(0, envelope([-0.9, 0.9], [-0.2, 0.5]), envelope([0.7, 1.1], [-0.9, -0.3]));
      const b = frame(500, envelope([0.5, 2.3], [-1.6, -1.1]), envelope([2.2, 3], [-2, -1.7]));
      expect(groundedEgressFits([a, b], origin, 380, 100, direction, ring)).toBe(true);
      expect(
        groundedEgressFits(
          [a, frame(250, envelope([-1.1, 0.9], [-0.2, 0.5]), a.actor), b],
          origin,
          380,
          100,
          direction,
          ring
        )
      ).toBe(false);
      expect(
        groundedEgressFits(
          [a, frame(250, a.target, envelope([-1, 0.2], [-0.2, 0.5])), b],
          origin,
          380,
          100,
          direction,
          ring
        )
      ).toBe(false);
      expect(groundedEgressFits([a, a], origin, 380, 100, direction, ring)).toBe(false);
    });
  }

  it('projects continuous local depth onto the ring without changing athlete scale', () => {
    expect(projectTravelFloor({ ring, initialDepth: 0 }, 380, 100, -1.8)).toBeCloseTo(200);
  });

  it.each([
    [1.5, -1.6],
    [-1.5, 1.6],
  ] as const)('authors paired grips, walking steps and grounded exit for %s, %s', (x, z) => {
    const file = groundedDragFile([x, z], 180, false);
    expect(readMove(file).ok).toBe(true);
    const poses = file.results[0].poses;
    expect(poses[0].defender.hips.forward).toBeCloseTo(0);
    expect(poses[0].defender.hips.right).toBeCloseTo(0);
    expect(poses.at(-1)?.defender.hips.forward).toBeCloseTo(x);
    expect(poses.at(-1)?.defender.hips.right).toBeCloseTo(z);
    expect(file.results[0].defenderEnds).toBe('down');
    expect(poses.find((p) => p.id === 'grip')?.attacker.leftHand.target.kind).toBe('body');
    expect(
      poses.some(
        (p) =>
          p.id.endsWith('_lift') && p.attacker.leftFoot.target.kind === 'space' && p.attacker.leftFoot.target.up > 0
      )
    ).toBe(true);
  });
});
