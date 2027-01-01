import { describe, expect, it } from 'vitest';
import { climbMotion, cornerRoute, projectCorner } from '../src/scenes/battle/climbMotion';
import { GYM } from '../src/data/arenaFile/gym';
import { matches } from '../src/data/moveFile/schema';
import { move } from '../src/data/moveFile/move';
import type { RingGeometry } from '../src/scenes/stage/types';

function ring(scale: number, left: number, right: number): RingGeometry {
  const floor = (z: number) => 370 * scale + z * 20 * scale;
  return {
    left,
    right,
    top: floor(-2.07),
    bottom: floor(2.07),
    postLeft: left,
    postRight: right,
    postY: floor(-2.07 + GYM.model.padInset) - GYM.authoring.padTop * 80 * scale,
    nativeDepth: { floor, at: (y) => (y / scale - 370) / 20, halfX: 2.5, halfZ: 2.07 },
  };
}

describe('corner climb transition', () => {
  it('uses the typed pose shape, staged alternating support, no impact or opponent animation, and an inward-facing pad endpoint', () => {
    const file = climbMotion(1.3);
    expect(matches(move, file)).toBe(true);
    expect(file.status).toBe('draft');
    const result = file.results[0];
    expect(result.impact).toBeNull();
    expect(result.attackerEnds).toBe('on_top_rope');
    const poses = result.poses;
    expect(poses.every((p) => JSON.stringify(p.defender) === JSON.stringify(poses[0].defender))).toBe(true);
    expect(poses[0].attacker.hips.up).toBeCloseTo(0.94);
    expect(poses[0].attacker.facing).toBe(180);
    expect(poses.at(-1)?.attacker.facing).toBe(0);
    const soles = poses.map((p) =>
      [p.attacker.rightFoot.target, p.attacker.leftFoot.target].map((target) =>
        target.kind === 'space' ? target.up : NaN
      )
    );
    expect(soles[0]).toEqual([0, 0]);
    expect(soles[1][0]).toBeCloseTo(GYM.model.ropeHeights.bottom);
    expect(soles[1][1]).toBe(0);
    expect(soles[3][0]).toBeCloseTo(GYM.model.ropeHeights.middle);
    expect(soles[3][1]).toBeCloseTo(GYM.model.ropeHeights.bottom);
    expect(soles.at(-1)).toEqual([1.3, 1.3]);
    expect(poses.every((p, i) => i === 0 || p.seconds > poses[i - 1].seconds)).toBe(true);
  });

  it.each([1, -1] as const)('projects the same physical approach and pad through resize, side %s', (inward) => {
    const before = ring(1, 90, 310);
    const after = ring(0.6, 110, 520);
    const metre = 80;
    const post = inward > 0 ? before.postLeft : before.postRight;
    const y = before.nativeDepth!.floor(0.8);
    const route = cornerRoute(before, inward, post + inward * metre * 1.8, y, metre, 0.6);
    if (!route) throw Error('No physical corner');
    expect(projectCorner(route, before, metre, 0)).toMatchObject({ x: post + inward * metre * 1.8, y });
    for (const progress of [0, 0.5, 1]) {
      const a = projectCorner(route, before, metre, progress);
      const b = projectCorner(route, after, metre * 0.6, progress);
      expect(((a.x - a.post) * inward) / metre).toBeCloseTo(((b.x - b.post) * inward) / (metre * 0.6));
      expect((b.floor - after.postY) / (metre * 0.6)).toBeCloseTo(route.padHeight);
      if (progress === 1) expect(b.y).toBeCloseTo(b.floor);
    }
    expect(cornerRoute(before, inward, post, y, 0, 0.6)).toBeUndefined();
  });
});
