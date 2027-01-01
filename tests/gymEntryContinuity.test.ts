import { describe, expect, it, vi } from 'vitest';
vi.mock('phaser', () => ({
  default: { Math: { Clamp: (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)) } },
}));
import { placeTeam, type Floor, type PlacementBout } from '../src/scenes/battle/placement';
import { applyUnitFacing, goHome, restingSpot, standUp } from '../src/scenes/battle/posing';
import type { CombatUnit } from '../src/scenes/battle/types';
import { ARENA_RING_BOUNDS } from '../src/scenes/battle/ringGeometry';
import { entryDirection, facingLeft, fitLiveEntry } from '../src/scenes/stage/nativeEntry';
import { reflowNative } from '../src/scenes/stage/nativeReflow';
import { stagePixelsPerMetre } from '../src/scenes/three/modelScale';
import type { RingGeometry } from '../src/scenes/stage/types';

const floor: Floor = {
  w: 390,
  h: 844,
  visibleH: 560,
  topHudSafeY: 100,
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
function picture(x = 0, y = 0) {
  return {
    x,
    y,
    flipX: false,
    visible: true,
    angle: 0,
    rotation: 0,
    frame: 0,
    displayHeight: 118,
    setPosition(nx: number, ny: number) {
      this.x = nx;
      this.y = ny;
      return this;
    },
    setFlipX(v: boolean) {
      this.flipX = v;
      return this;
    },
    setFrame(v: number) {
      this.frame = v;
      return this;
    },
    setAngle(v: number) {
      this.angle = v;
      return this;
    },
    setVisible(v: boolean) {
      this.visible = v;
      return this;
    },
    setAlpha() {
      return this;
    },
    setScale() {
      return this;
    },
    setDepth() {
      return this;
    },
  };
}
function unit(team: 'player' | 'rival') {
  return {
    team,
    uid: team,
    activeSlot: 0,
    ko: false,
    onApron: false,
    heightScale: 1,
    homeX: 0,
    homeY: 0,
    appearance: { model: team },
    spriteKey: team,
    sprite: picture(),
    shadow: picture(),
    stance: 'up',
    lieX: 0,
    sta: 85,
    maxSta: 85,
  } as unknown as CombatUnit;
}
function fixture() {
  const a = unit('player'),
    b = unit('rival');
  const bout = {
    phase: 'intro',
    match: { format: '1v1', activeSlots: 1, bgKey: 'arena_indie' },
    players: [a],
    rivals: [b],
    outside: new Set<string>(),
    ringBox: { left: 8, right: 382, top: 400, bottom: 500 },
    stage: { representsUnit: () => false },
    tweens: { add: vi.fn() },
  } as unknown as PlacementBout;
  const layout = (f = floor) => {
    placeTeam(bout, f, [a], true);
    placeTeam(bout, f, [b], false);
  };
  return { a, b, bout, layout };
}
describe('actual gym support placement keeps both settled positions rather than returning to team homes', () => {
  it('spawns on opposite sides, then does not move or reorient after ordinary settlement/redraw', () => {
    const { a, b, bout, layout } = fixture();
    layout();
    expect(a.sprite!.x).toBeLessThan(b.sprite!.x);
    expect(a.sprite!.x).toBe(a.homeX);
    expect(b.sprite!.x).toBe(b.homeX);
    expect(a.sprite!.flipX).toBe(false);
    expect(b.sprite!.flipX).toBe(true);
    bout.phase = 'animating';
    a.sprite!.setPosition(290, 470).setFlipX(true);
    b.sprite!.setPosition(150, 455).setFlipX(false);
    b.stance = 'down';
    b.lieX = 150;
    layout();
    for (const u of [a, b]) {
      applyUnitFacing(u);
      expect(goHome(bout, u, 240)).toBe(0);
    }
    bout.phase = 'player_menu';
    layout();
    expect([a.sprite!.x, a.sprite!.y, a.sprite!.flipX, b.sprite!.x, b.sprite!.y, b.sprite!.flipX]).toEqual([
      290,
      470,
      true,
      150,
      455,
      false,
    ]);
    expect(restingSpot(bout, b)).toEqual({ x: 150, y: 455 });
    expect(bout.tweens.add).not.toHaveBeenCalled();
  });
  it.each([true, false])(
    'a successful turned-away recovery faces the actual opponent after side swap %s',
    (swapped) => {
      const { a, b, bout, layout } = fixture();
      layout();
      bout.phase = 'animating';
      const actorX = swapped ? 290 : 110;
      const foeX = swapped ? 110 : 290;
      const originalScale = a.unitScale;
      a.sprite!.setPosition(actorX, 470).setFlipX(!swapped);
      b.sprite!.setPosition(foeX, 470).setFlipX(!swapped);
      a.stance = 'back';
      // Ordinary settling must keep the authored turned-away result until recovery.
      applyUnitFacing(a);
      expect(a.sprite!.flipX).toBe(!swapped);
      standUp(bout, a);
      expect(a.stance).toBe('up');
      expect(a.sprite!.flipX).toBe(swapped);
      expect([a.sprite!.x, a.sprite!.y, b.sprite!.x, b.sprite!.y]).toEqual([actorX, 470, foeX, 470]);
      expect(a.unitScale).toBe(originalScale);
      expect(bout.tweens.add).not.toHaveBeenCalled();
    }
  );
  it('maps both actors through one common metre and screen centre, not different team-home offsets', () => {
    const { a, b, bout, layout } = fixture();
    layout();
    bout.phase = 'player_menu';
    a.sprite!.setPosition(290, 470).setFlipX(true);
    b.sprite!.setPosition(150, 455).setFlipX(false);
    const old = a.unitScale,
      gap = (a.sprite!.x - b.sprite!.x) / old,
      depth = (a.sprite!.y - b.sprite!.y) / old;
    layout({
      ...floor,
      w: 844,
      h: 390,
      visibleH: 230,
      matLeftX: 250,
      matRightX: 594,
      matTopY: 150,
      matBottomY: 200,
      bgLeft: 150,
      bgTop: 70,
      bgW: 544,
      bgH: 272,
    });
    expect((a.sprite!.x - b.sprite!.x) / a.unitScale).toBeCloseTo(gap, 8);
    expect((a.sprite!.y - b.sprite!.y) / a.unitScale).toBeCloseTo(depth, 8);
    expect(a.sprite!.flipX).toBe(true);
    expect(b.sprite!.flipX).toBe(false);
    layout();
    expect(a.sprite!.x).toBeCloseTo(290, 8);
    expect(b.sprite!.x).toBeCloseTo(150, 8);
    expect(a.sprite!.y).toBeCloseTo(470, 8);
    expect(b.sprite!.y).toBeCloseTo(455, 8);
  });
});

const ring: RingGeometry = {
  left: 0,
  right: 400,
  top: 0,
  bottom: 200,
  postLeft: 0,
  postRight: 400,
  postY: 0,
  interiorAt: () => [0, 400],
};
const roots = { a: -0.4, b: 0.4 },
  envelope = { x: [-1.4, 1.4] as const, z: [-0.4, 0.4] as const };
const actor = (x: number, y = 130, stance: CombatUnit['stance'] = 'up') => ({ x, y, stance });
describe('entry from actual actors', () => {
  it('mirrors by occupied order, not team, preserves author yaw and the rigid relative contact frame', () => {
    const a = actor(280),
      b = actor(180);
    const dir = entryDirection(a, b, roots, 1);
    expect(dir).toBe(-1);
    expect(facingLeft(0, dir)).toBe(true);
    expect(facingLeft(180, dir)).toBe(false);
    expect(fitLiveEntry(a, b, roots, 100, dir, ring, envelope)).toEqual({ origin: 220, floor: 130 });
    expect(entryDirection(b, a, roots, -1)).toBe(1);
  });
  it('refuses to drag a grounded actor to make room but allows the other actor to approach', () => {
    const down = actor(185, 130, 'down');
    expect(fitLiveEntry(actor(70), down, roots, 100, 1, ring, envelope)).toEqual({ origin: 145, floor: 130 });
    // The whole outcome needs 1.4m on either side. A target at 390 would need a substantial drag.
    expect(fitLiveEntry(actor(310), actor(390, 130, 'down'), roots, 100, 1, ring, envelope)).toBeUndefined();
    expect(fitLiveEntry(actor(310), actor(390), roots, 100, 1, ring, envelope)).toEqual({ origin: 260, floor: 130 });
  });
  it('reflows a rejected nominal-home assumption without changing relative actor metres or settled depth', () => {
    const metre = stagePixelsPerMetre(1.6);
    const m = {
      o: {
        attacker: { unitScale: 1.6, homeX: 125 },
        target: { homeX: 265, homeY: 450, continuityCentreX: 195 },
        move: { id: 'quick_jabs' },
        outcome: 'land' as const,
      },
      dir: 1 as const,
      metre,
      origin: 220,
      floor: 470,
      anchor: { attackerX: 125, targetX: 265, centreX: 195 },
      liveEntry: true,
      baseFloor: 450,
      entryFloor: { attacker: 465, defender: 470 },
      legs: [{ from: 180, to: 200, ms: 200 }],
      target: { from: 250, to: 260, ms: 150 },
    };
    const gap = (m.target.from - m.legs[0].from) / metre;
    Object.assign(m.o.attacker, { unitScale: 1, homeX: 340 });
    Object.assign(m.o.target, { homeX: 505, homeY: 190, continuityCentreX: 422 });
    expect(reflowNative(m, ring)).toBe(true);
    expect((m.target.from - m.legs[0].from) / m.metre).toBeCloseTo(gap, 8);
    expect((m.floor - 190) / m.metre).toBeCloseTo(20 / metre, 8);
    expect(reflowNative(m, ring)).toBe(false);
  });
});
