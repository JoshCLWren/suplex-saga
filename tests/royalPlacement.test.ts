import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Math: { Clamp: (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)) } },
}));

import { placeTeam, type Floor, type PlacementBout } from '../src/scenes/battle/placement';
import { ARENA_RING_BOUNDS } from '../src/scenes/battle/ringGeometry';
import type { CombatUnit } from '../src/scenes/battle/types';

const floor: Floor = {
  w: 390,
  h: 844,
  visibleH: 844,
  topHudSafeY: 40,
  matLeftX: 8,
  matRightX: 382,
  matTopY: 400,
  matBottomY: 500,
  floorView: false,
  bounds: ARENA_RING_BOUNDS.arena_indie,
  bgLeft: -155,
  bgTop: 300,
  bgW: 700,
  bgH: 350,
};

/** A man whose last move left him at 300, though he stood at 100 when he was last placed. */
function moved(): CombatUnit {
  return {
    uid: 'u0',
    activeSlot: 0,
    ko: false,
    onApron: false,
    heightScale: 1,
    homeX: 100,
    homeY: 450,
    sprite: { x: 300, y: 450, visible: true },
  } as unknown as CombatUnit;
}

const midMove = (brawl: object | undefined) =>
  ({
    brawl,
    phase: 'animating',
    totalTurns: 3,
    match: {},
    outside: new Set<string>(),
    players: [],
  }) as unknown as PlacementBout;

describe('fitting the ring again in the middle of a turn', () => {
  it('leaves a man in a battle royal where his move took him', () => {
    const man = moved();
    placeTeam(midMove({}), floor, [man], true);
    expect([man.sprite!.x, man.sprite!.y, man.homeX]).toEqual([300, 450, 300]);
  });

  it('still carries a man with a corner along with the ring', () => {
    const man = moved();
    placeTeam(midMove(undefined), floor, [man], true);
    expect(man.sprite!.x).toBe(300 + man.homeX - 100);
  });
});
