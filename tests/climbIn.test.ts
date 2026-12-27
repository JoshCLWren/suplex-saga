import { describe, expect, it, vi } from 'vitest';
import { climbIn } from '../src/scenes/battle/climbIn';
import { POSE } from '../src/systems/paperDoll';

const walked: { x: number; y: number }[] = [];
vi.mock('phaser', () => ({
  default: { Math: { Clamp: (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)) } },
}));
vi.mock('../src/scenes/battle/posing', () => ({ applyUnitFacing: () => {}, setIdleExpression: () => {} }));
vi.mock('../src/scenes/battle/timing', () => ({
  tween: async (_: unknown, c: { targets: { x: number; y: number }; x?: number; y?: number }) => {
    c.targets.x = c.x ?? c.targets.x;
    c.targets.y = c.y ?? c.targets.y;
  },
  walk: async (_: unknown, u: { sprite: { x: number; y: number } }, x: number, y: number) => {
    walked.push({ x: u.sprite.x, y: u.sprite.y });
    u.sprite.x = x;
    u.sprite.y = y;
  },
}));

function man(x: number) {
  const frames: number[] = [];
  const places: number[] = [];
  const sprite = {
    x,
    y: 300,
    depth: 25,
    setPosition(px: number, py: number) {
      this.x = px;
      this.y = py;
      places.push(px);
      return this;
    },
    setFlipX() {
      return this;
    },
    setDepth(d: number) {
      this.depth = d;
      return this;
    },
    setFrame(f: number) {
      frames.push(f);
      return this;
    },
    setAngle() {
      return this;
    },
  };
  return { u: { sprite, visibleHeight: 100 }, frames, places };
}

const bout = (outside: string[] = []) => ({
  outside: new Set(outside),
  ringBox: { left: 100, right: 500, top: 200, bottom: 400 },
  stage: { ring: {} },
});

describe('climbing back into the ring (#213)', () => {
  it('starts outside the nearer ropes, climbs through them and walks to his spot', async () => {
    for (const [x, outsideRope] of [
      [200, (px: number) => px < 100],
      [400, (px: number) => px > 500],
    ] as const) {
      walked.length = 0;
      const { u, frames, places } = man(x);
      await climbIn(bout() as never, u as never);
      expect(outsideRope(places[0])).toBe(true);
      expect(frames).toEqual([POSE.HANG, POSE.CLING, POSE.AIRBORNE, POSE.IDLE]);
      // inside the ropes before the walk
      expect(walked[0].x).toBeGreaterThan(100);
      expect(walked[0].x).toBeLessThan(500);
      expect([u.sprite.x, u.sprite.y, u.sprite.depth]).toEqual([x, 300, 25]);
    }
  });

  it('does nothing while the view is still on the floor', async () => {
    const { u, frames } = man(200);
    await climbIn(bout(['other']) as never, u as never);
    expect(frames).toEqual([]);
  });
});
