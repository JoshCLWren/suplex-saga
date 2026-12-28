import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Math: { Clamp: (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)) } },
}));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: () => {} } }));

import { layoutArena } from '../src/scenes/battle/arena';
import { ARENA_RING_BOUNDS } from '../src/scenes/battle/ringGeometry';
import type { CombatUnit } from '../src/scenes/battle/types';

function man(uid: string, more: object = {}) {
  return {
    uid,
    activeSlot: 0,
    ko: false,
    onApron: false,
    stance: 'up',
    heightScale: 1,
    homeX: 0,
    homeY: 0,
    ...more,
  } as unknown as CombatUnit;
}

type ArenaBout = Parameters<typeof layoutArena>[0];

/** A singles bout on the given screen, with the given men out on the floor. */
function makeBout(w: number, h: number, outside: string[], bgKey = 'arena_stadium') {
  const players = [man('p0')];
  const rivals = [man('r0')];
  const bout = {
    scale: { width: w, height: h },
    match: { bgKey },
    outside: new Set(outside),
    players,
    rivals,
    phase: 'idle',
    brawl: undefined,
    bgImage: {
      width: 2048,
      height: 1024,
      texture: { key: bgKey },
      setTexture(k: string) {
        this.texture.key = k;
        return this;
      },
      setScale() {
        return this;
      },
      setPosition() {
        return this;
      },
    },
    stage: { showReferee() {}, layoutReferee() {}, ring: {}, view: {} },
    time: { delayedCall() {} },
    ringside: { place() {} },
  } as unknown as ArenaBout;
  return { bout, players, rivals };
}

describe('wrestler size when one man leaves the ring (#508)', () => {
  it.each(Object.keys(ARENA_RING_BOUNDS))(
    'at 844x390 on %s the man left in the ring keeps his in-ring height and his head clears the health bars',
    (bgKey) => {
      // both in: his in-ring height
      const bothIn = makeBout(844, 390, [], bgKey);
      layoutArena(bothIn.bout);
      const inRingHeight = bothIn.players[0].visibleHeight;

      // one out: the rival is thrown out, the player is left standing in the ring
      const oneOut = makeBout(844, 390, ['r0'], bgKey);
      layoutArena(oneOut.bout);
      const ringMan = oneOut.players[0];
      const topHudSafeY = oneOut.bout.lastTopHudSafeY;
      const head = ringMan.homeY - ringMan.visibleHeight;

      expect(ringMan.visibleHeight).toBeGreaterThanOrEqual(0.75 * inRingHeight);
      expect(head).toBeGreaterThanOrEqual(topHudSafeY);
    }
  );

  it('a tall man left in the ring still clears the health bars at 844x390', () => {
    const bothIn = makeBout(844, 390, []);
    bothIn.players[0].heightScale = 1.14;
    layoutArena(bothIn.bout);
    const inRingHeight = bothIn.players[0].visibleHeight;

    const oneOut = makeBout(844, 390, ['r0']);
    oneOut.players[0].heightScale = 1.14;
    layoutArena(oneOut.bout);
    const ringMan = oneOut.players[0];

    expect(ringMan.visibleHeight).toBeGreaterThanOrEqual(0.75 * inRingHeight);
    expect(ringMan.homeY - ringMan.visibleHeight).toBeGreaterThanOrEqual(oneOut.bout.lastTopHudSafeY);
  });

  it('does not change the size on a screen that was already right (390x844)', () => {
    const bothIn = makeBout(390, 844, []);
    layoutArena(bothIn.bout);
    const inRingHeight = bothIn.players[0].visibleHeight;

    const oneOut = makeBout(390, 844, ['r0']);
    layoutArena(oneOut.bout);
    const ringMan = oneOut.players[0];

    expect(ringMan.visibleHeight).toBeCloseTo(inRingHeight, 5);
    expect(ringMan.homeY - ringMan.visibleHeight).toBeGreaterThanOrEqual(oneOut.bout.lastTopHudSafeY);
  });

  it('keeps the man on the floor and the managers on screen above the command panel', () => {
    const { bout, rivals } = makeBout(844, 390, ['r0']);
    const managerYs: number[] = [];
    (bout.ringside as unknown as { place: (side: string, x: number, y: number, h: number) => void }).place = (
      _side,
      _x,
      y
    ) => {
      managerYs.push(y);
    };
    layoutArena(bout);
    const bottom = bout.stage.view.bottom;

    const floorMan = rivals[0];
    expect(floorMan.homeY).toBeGreaterThanOrEqual(0);
    expect(floorMan.homeY).toBeLessThanOrEqual(bottom);
    expect(managerYs.length).toBe(2);
    for (const y of managerYs) {
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(bottom);
    }
  });
});
