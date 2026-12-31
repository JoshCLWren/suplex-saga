import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Math: { Clamp: (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)) } },
}));

import { placeTeam, type Floor, type PlacementBout } from '../src/scenes/battle/placement';
import { ARENA_RING_BOUNDS } from '../src/scenes/battle/ringGeometry';
import type { CombatUnit } from '../src/scenes/battle/types';

const SCREENS = [
  [390, 844],
  [844, 390],
  [1280, 800],
];

/** A floor shaped like the painted ring, filling the screen's width. The pictures are 2:1. */
function floorFor(arena: string, w: number, h: number): Floor {
  const bounds = ARENA_RING_BOUNDS[arena];
  const bgW = Math.max(w, 700);
  const bgH = bgW / 2;
  const bgLeft = (w - bgW) / 2;
  const bgTop = h * 0.75 - bgH * bounds.matBottom;
  return {
    w,
    h,
    visibleH: h,
    topHudSafeY: 40,
    matLeftX: Math.max(8, bgLeft + bgW * bounds.matLeft),
    matRightX: Math.min(w - 8, bgLeft + bgW * bounds.matRight),
    matTopY: bgTop + bgH * bounds.matTop,
    matBottomY: bgTop + bgH * bounds.matBottom,
    floorView: false,
    bounds,
    bgLeft,
    bgTop,
    bgW,
    bgH,
  };
}

function team(size: number): CombatUnit[] {
  return Array.from({ length: size }, (_, i) => ({
    uid: `u${i}`,
    activeSlot: i,
    ko: false,
    onApron: false,
    heightScale: 1,
  })) as unknown as CombatUnit[];
}

const bout = {
  brawl: undefined,
  phase: 'idle',
  totalTurns: 0,
  match: {},
  outside: new Set<string>(),
  players: [],
} as unknown as PlacementBout;

describe('feet stay on the mat (#236)', () => {
  it('puts every man who is in the ring on it, for each ring, screen shape, team size and side', () => {
    const off: string[] = [];
    for (const arena of Object.keys(ARENA_RING_BOUNDS)) {
      for (const [w, h] of SCREENS) {
        const floor = floorFor(arena, w, h);
        for (const size of [1, 2, 3]) {
          for (const isPlayer of [true, false]) {
            const men = team(size);
            placeTeam(bout, floor, men, isPlayer);
            for (const m of men) {
              const onX = m.homeX >= floor.matLeftX && m.homeX <= floor.matRightX;
              const onY = m.homeY >= floor.matTopY && m.homeY <= floor.matBottomY;
              if (!onX || !onY) off.push(`${arena} ${w}x${h} ${size} ${isPlayer ? 'ours' : 'theirs'}: ${m.uid}`);
            }
          }
        }
      }
    }
    expect(off).toEqual([]);
  });
});

it('enlarges ordinary portrait singles but not an effective-one tag team or a floor view', () => {
  const placementFloor = { ...floorFor('arena_indie', 390, 844), bgH: 600 };
  const run = (format: PlacementBout['match']['format'], floorView = false) => {
    const players = team(1);
    const rivals = team(1);
    placeTeam(
      { ...bout, match: { ...bout.match, format, activeSlots: 1 }, players, rivals },
      { ...placementFloor, floorView },
      players,
      true
    );
    return players[0].visibleHeight;
  };
  expect(run('1v1')).toBeGreaterThan(run('tag'));
  expect(run('tag')).toBeCloseTo(run('1v1', true));
});

it('uses the same physical stage scale for both model-backed fighters regardless of legacy cast height', () => {
  const floor = floorFor('arena_indie', 390, 844);
  const [a] = team(1);
  const [b] = team(1);
  Object.assign(a, { uid: 'a', heightScale: 0.82, appearance: { model: 'a-real-model' } });
  Object.assign(b, { uid: 'b', heightScale: 1.26, appearance: { model: 'b-real-model' } });
  const run = (players: CombatUnit[], rivals: CombatUnit[]) => {
    const match: PlacementBout['match'] = { ...bout.match, format: '1v1', activeSlots: 1 };
    const current = { ...bout, match, players, rivals };
    placeTeam(current, floor, players, true);
    placeTeam(current, floor, rivals, false);
    return [a.unitScale, b.unitScale];
  };
  const first = run([a], [b]);
  expect(first[0]).toBeCloseTo(first[1], 8);
  expect(run([b], [a])).toEqual(first);
});
