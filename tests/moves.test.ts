import { describe, expect, it } from 'vitest';
import { COMMON_MOVES, CUTS, cutId, loopsOf, findMove, getMove, MOVES, moveLength, sampleMove } from '../src/data/moves';
import { DOLL_FRAME_COUNT, frameOfPose, POSE, runFrame, walkFrame } from '../src/systems/paperDoll';
import { floorHeight } from '../tools/move-editor/snap';
import { ALL_WRESTLER_LIST, FREE_STRIKES, WEAPON_CATALOG } from '../src/data/roster';
import { hitCap } from '../src/systems/matchRules';
import { TIRED_COST, landChance, momentumGain, type Mover, recoverChance, refSeesChance, type Victim, whyNot } from '../src/systems/moveRules';

const me: Mover = { sta: 100, maxSta: 100, momentum: 100, injury: null, onTop: false };
const up: Victim = { stance: 'up', hpRatio: 1, staRatio: 1 };
const worn: Victim = { stance: 'up', hpRatio: 0.3, staRatio: 0.2 };

describe('the move list', () => {
  it('has a real animation for everything anyone can do', () => {
    const names = [
      ...ALL_WRESTLER_LIST.flatMap((w) => w.moves.map((m) => m.name)),
      ...Object.values(FREE_STRIKES).flat(),
      ...Object.values(WEAPON_CATALOG).map((w) => w.name),
      ...COMMON_MOVES,
      'Low Blow',
    ];
    expect(names.filter((n) => !findMove(n))).toEqual([]);
  });

  it('plays every move without a broken number', () => {
    const ring = { nearRope: -3, farRope: 3, post: -3, postY: 1.2 };
    for (const m of MOVES.values()) {
      expect(moveLength(m.keys), m.name).toBeGreaterThan(400);
      for (let ms = 0; ms <= moveLength(m.keys); ms += 90) {
        const f = sampleMove(m.keys, ms, ring);
        for (const n of [f.a.x, f.a.y, f.a.r, f.d.x, f.d.y, f.d.r]) expect(Number.isFinite(n), `${m.name} at ${ms}`).toBe(true);
      }
    }
  });
});

describe('prices and conditions', () => {
  const bomb = getMove('Sit-Out Powerbomb');

  it('says exactly what is missing', () => {
    expect(whyNot(bomb, me, up)).toContain('health');
    expect(whyNot(bomb, me, worn)).toBeNull();
    expect(whyNot(bomb, { ...me, momentum: 0 }, worn)).toBe(`Needs ${bomb.rules.momentum} momentum`);
    expect(whyNot(bomb, { ...me, sta: 5 }, worn)).toContain('stamina');
    expect(whyNot(getMove('Stomp'), me, up)).toBe('He must be down');
  });

  it('only dives from the top rope, and only where there are ropes', () => {
    const dive = getMove('Diving Elbow Drop');
    const down: Victim = { ...worn, stance: 'down' };
    expect(whyNot(dive, me, down)).toContain('turnbuckle');
    expect(whyNot(dive, { ...me, onTop: true }, down)).toBeNull();
    expect(whyNot(dive, { ...me, onTop: true }, down, false)).toBe('No ropes here');
  });

  it('always leaves a tired wrestler with something to earn momentum', () => {
    const cheap = [...MOVES.values()].filter((m) => m.rules.momentum === 0 && m.rules.stamina <= 7 && m.group === 'strike');
    expect(cheap.length).toBeGreaterThan(0);
    expect(momentumGain(cheap[0])).toBeGreaterThan(0);
  });
});

describe('does it land', () => {
  it('is likelier on a worn man and unlikelier when repeated or tired', () => {
    const m = getMove('Body Slam');
    expect(landChance(m, me, worn)).toBeGreaterThan(landChance(m, me, up));
    expect(landChance(m, me, up, 2)).toBeLessThan(landChance(m, me, up));
    expect(landChance(m, { sta: 5, maxSta: 100 }, up)).toBeLessThan(landChance(m, me, up));
  });

  it('takes 30 points off for an empty tank, and half that for half a tank', () => {
    const m = getMove('Body Slam');
    const at = (sta: number) => landChance(m, { sta, maxSta: 100 }, up);
    expect(at(100) - at(0)).toBeCloseTo(TIRED_COST);
    expect(at(100) - at(50)).toBeCloseTo(TIRED_COST / 2);
    expect(TIRED_COST).toBe(0.3);
  });

  it('keeps every other chance inside sensible limits', () => {
    expect(recoverChance({ hpRatio: 1, staRatio: 1 })).toBeGreaterThan(recoverChance({ hpRatio: 0.1, staRatio: 0 }));
    expect(refSeesChance(5, 0.06)).toBeLessThan(refSeesChance(0));
    expect(refSeesChance(9, 1)).toBeGreaterThan(0);
    expect(hitCap(2)).toBeGreaterThan(hitCap(1));
    expect(hitCap(9)).toBeLessThanOrEqual(0.38);
  });
});

describe('putting part of a man behind the other', () => {
  const ring = { nearRope: -3, farRope: 3, post: -3, postY: 1.2 };
  const body = { p: 'sitpull' as const, x: 0, y: 0, r: 0, f: 1 as const };

  it('lasts from the step that says so until the next step', () => {
    const keys = [
      { t: 0, a: { ...body }, d: { ...body }, e: 'steady' as const },
      { t: 100, a: { ...body, tuck: true }, d: { ...body }, e: 'steady' as const },
      { t: 200, a: { ...body }, d: { ...body }, e: 'steady' as const },
    ];
    expect([50, 150, 200].map((ms) => sampleMove(keys, ms, ring).a.tuck ?? false)).toEqual([false, true, false]);
  });

  it('has loops for every step a move tucks, and they all fit one sprite sheet', () => {
    const sets = new Set<string>();
    for (const m of MOVES.values()) {
      for (const k of m.keys) {
        for (const b of [k.a, k.d]) {
          if (!b.tuck) continue;
          const loops = loopsOf(b);
          expect(loops.length, `${m.name} ${b.p}`).toBeGreaterThan(0);
          sets.add(cutId(b.p, loops));
        }
      }
    }
    expect(MOVES.get('camel_clutch')!.keys.some((k) => k.a.tuck)).toBe(true);
    // phones stop at 4096 pixels: 18 rows of 8, after the whole poses, two frames to a set
    expect(DOLL_FRAME_COUNT + sets.size * 2).toBeLessThanOrEqual(144);
  });

  it("uses a step's own loops before the pose's", () => {
    const own: Array<Array<[number, number]>> = [[[1, 1], [9, 1], [9, 9]]];
    expect(loopsOf({ p: 'sitpull', cut: own })).toBe(own);
    expect(loopsOf({ p: 'sitpull' })).toBe(CUTS.sitpull);
    expect(cutId('sitpull', own)).not.toBe(cutId('sitpull', CUTS.sitpull!));
  });
});

describe('snapping a man to the mat', () => {
  // a post one body tall, standing on the middle of the frame's feet line
  const post: Array<[number, number]> = [[0, -0.5], [0, 0.5]];

  it('puts his lowest point on the floor however he is tilted', () => {
    expect(floorHeight(post, 0, 1)).toBeCloseTo(0);
    expect(floorHeight(post, 90, 1)).toBeCloseTo(-0.5);
    expect(floorHeight([[0.3, 0]], 90, -1)).toBeCloseTo(-0.8);
  });
});

describe('walking', () => {
  it('plays four different painted steps, never the punch', () => {
    const frames = [0, 1, 2, 3].map(walkFrame);
    expect(new Set(frames).size).toBe(4);
    expect(frames).not.toContain(POSE.WALK_2);
    expect(walkFrame(4)).toBe(frames[0]);
    const run = [0, 1, 2, 3].map(runFrame);
    expect(new Set([...frames, ...run]).size).toBe(8);
    expect(['run_1', 'run_2', 'run_3', 'run_4'].map((p) => frameOfPose(p as Parameters<typeof frameOfPose>[0]))).toEqual(run);
    expect(['walk_1', 'walk_2', 'walk_3', 'walk_4'].map((p) => frameOfPose(p as Parameters<typeof frameOfPose>[0]))).toEqual(frames);
  });
});
