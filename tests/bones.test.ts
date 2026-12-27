import { describe, expect, it } from 'vitest';
import { AVERAGE, place, reach, twoBone, type BoneDef } from '../src/systems/bones';

const arm: BoneDef[] = [
  { name: 'upper', parent: null, x: 0, y: 0, angle: 0, length: 50 },
  { name: 'lower', parent: 'upper', x: 50, y: 0, angle: 0, length: 40 },
];

describe('bones', () => {
  it('hangs each part from its parent joint', () => {
    const p = place(arm, { upper: 90 }, { x: 10, y: 20 });
    expect(p.lower.x).toBeCloseTo(10);
    expect(p.lower.y).toBeCloseTo(70);
    expect(p.lower.tipY).toBeCloseTo(110);
  });

  it('keeps the head on the neck in any pose', () => {
    for (const torso of [-60, 0, 45, 120]) {
      const p = place(AVERAGE, { torso, neck: 30 }, { x: 200, y: 300, angle: 15 });
      expect(Math.hypot(p.head.x - p.neck.tipX, p.head.y - p.neck.tipY)).toBeLessThan(1e-9);
    }
  });

  it('puts a hand on a reachable target, bending either way', () => {
    for (const bend of [1, -1] as const) {
      const [a1, a2] = twoBone(0, 0, 50, 40, 60, 30, bend);
      const midX = 50 * Math.cos((a1 * Math.PI) / 180);
      const midY = 50 * Math.sin((a1 * Math.PI) / 180);
      expect(midX + 40 * Math.cos((a2 * Math.PI) / 180)).toBeCloseTo(60, 5);
      expect(midY + 40 * Math.sin((a2 * Math.PI) / 180)).toBeCloseTo(30, 5);
    }
  });

  it('points straight at a target out of reach', () => {
    const [a1, a2] = twoBone(0, 0, 50, 40, 500, 0, 1);
    expect(a1).toBeCloseTo(0, 3);
    expect(a2).toBeCloseTo(0, 3);
  });

  it('reaches a target from a rig, through the parent chain', () => {
    const root = { x: 100, y: 400, angle: 10 };
    const target = { x: 190, y: 260 };
    const pose = reach(AVERAGE, { torso: 20 }, root, 'upperArm', 'forearm', target, 1);
    const p = place(AVERAGE, pose, root);
    expect(p.forearm.tipX).toBeCloseTo(target.x, 4);
    expect(p.forearm.tipY).toBeCloseTo(target.y, 4);
    expect(p.hand.x).toBeCloseTo(target.x, 4);
  });
});
