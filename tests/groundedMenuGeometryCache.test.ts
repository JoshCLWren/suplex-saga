import { afterEach, expect, test, vi } from 'vitest';
import { matchFiles, matchSpec } from '../src/data/moveFile/catalogue';
import { NativePreparation, type NativeRequest, type PlacementVerdict } from '../src/scenes/stage/nativePreparation';
import type { PairScene } from '../src/scenes/three/pairRenderer';
import type { RingGeometry } from '../src/scenes/stage/types';
import type { CombatUnit } from '../src/scenes/battle/types';
import { groundMoveSpace, groundPinSpace, NO_GROUND_ROOM } from '../src/scenes/battle/groundedSpace';
import { ordinaryPinCandidates } from '../src/scenes/battle/pinCover';
import { pickRivalMove } from '../src/scenes/battle/rivalAI';
import { whyNotMove } from '../src/scenes/battle/boutRules';
import stomp from '../moves/stomp.json';
import elbow from '../moves/elbow_drop.json';
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/scenes/three/pairRenderer', () => ({ pairScene: vi.fn() }));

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
const makeActor = (team: 'player' | 'rival', x: number, stance: 'up' | 'down') => {
  return {
    team,
    appearance: { model: team },
    outCold: false,
    unitScale: (100 * 1.85) / 118,
    homeY: 200,
    spatialContinuity: true,
    stance,
    sprite: { x, y: 200, flipX: false },
    hp: 100,
    maxHp: 100,
    sta: 90,
    maxSta: 100,
    momentum: 100,
    lieFace: 'up',
  } as CombatUnit;
};
function fixture() {
  const a = makeActor('player', 400, 'up'),
    b = makeActor('rival', 20, 'down');
  const move = matchFiles.put(stomp);
  if (!move.ok) throw Error(move.problems.join('; '));
  const request: NativeRequest = { attacker: a, target: b, move: matchSpec(move.move), outcome: 'land', fitRing: true };
  const scene: PairScene = {
    length: 1000,
    draw: vi.fn(() => {
      throw Error('warm must never paint');
    }),
    placementBounds: vi.fn(() => ({ x: [-1, 1] as const, z: [-0.5, 0.5] as const })),
    placementStart: vi.fn(() => ({ a: -0.5, b: 0 })),
    dispose: vi.fn(),
  };
  return { a, b, move: matchSpec(move.move), request, scene };
}
afterEach(() => {
  matchFiles.remove('stomp');
  matchFiles.remove('elbow_drop');
});

test('cached native placement refuses edge before a render, then accepts same move from center even with standing attacker far away', async () => {
  const f = fixture(),
    load = vi.fn(async () => f.scene),
    prep = new NativePreparation(load);
  const stage = {
    ring,
    groundSpace: (o: NativeRequest) => prep.verdict(o, ring),
    warmGroundSpace: (o: NativeRequest) => prep.warm(o, ring),
  };
  expect(groundMoveSpace(stage, f.a, f.b, f.move)).toBe('unknown');
  const warm = prep.warm(f.request, ring)!;
  expect(prep.warm(f.request, ring)).toBe(warm);
  await warm;
  expect(load).toHaveBeenCalledOnce();
  expect(f.scene.draw).not.toHaveBeenCalled();
  expect(f.scene.dispose).toHaveBeenCalledOnce();
  expect(groundMoveSpace(stage, f.a, f.b, f.move)).toBe('no-room');
  expect(whyNotMove({ hasRopes: () => true, stage } as never, f.a, f.b, f.move)).toBe(NO_GROUND_ROOM);
  expect(await prep.check(f.request, ring)).toBe(false);
  expect(load).toHaveBeenCalledOnce();
  f.b.sprite!.x = 250;
  expect(groundMoveSpace(stage, f.a, f.b, f.move)).toBe('fits');
  expect(whyNotMove({ hasRopes: () => true, stage } as never, f.a, f.b, f.move)).toBeNull();
  expect(await prep.check(f.request, ring)).toBe(true);
  expect(load).toHaveBeenCalledTimes(2);
  expect(f.scene.placementBounds).toHaveBeenCalledOnce();
  expect(f.scene.draw).not.toHaveBeenCalled();
});

test('queued warm is serial and snapshots actual cast state before another action changes it', async () => {
  const f = fixture();
  const other = matchFiles.put(elbow);
  if (!other.ok) throw Error(other.problems.join('; '));
  let firstResolve!: () => void;
  const gate = new Promise<void>((done) => {
    firstResolve = done;
  });
  const seen: boolean[] = [];
  const load = vi.fn(async (o: NativeRequest) => {
    seen.push(Boolean(o.target.outCold));
    if (seen.length === 1) await gate;
    return f.scene;
  });
  const prep = new NativePreparation(load);
  const first = prep.warm(f.request, ring)!;
  const second = prep.warm({ ...f.request, move: matchSpec(other.move) }, ring)!;
  await Promise.resolve();
  expect(load).toHaveBeenCalledOnce();
  f.b.outCold = true;
  firstResolve();
  await Promise.all([first, second]);
  expect(seen).toEqual([false, false]);
  expect(prep.verdict(f.request, ring)).toBe('unknown');
  f.b.outCold = false;
  expect(prep.verdict(f.request, ring)).toBe('no-room');
});

test('both native cover mirrors must be proven impossible before refusing a pin', () => {
  const f = fixture();
  const files = ordinaryPinCandidates(f.a, f.b);
  expect(ordinaryPinCandidates(f.a, f.b)[0]).toBe(files[0]);
  const stage = {
    ring,
    groundSpace: vi.fn<(o: NativeRequest) => PlacementVerdict>((o) =>
      o.internalFile === files[0] ? 'no-room' : 'unknown'
    ),
  };
  expect(groundPinSpace(stage as never, f.a, f.b)).toBe('unknown');
  stage.groundSpace.mockImplementation(() => 'no-room');
  expect(groundPinSpace(stage as never, f.a, f.b)).toBe('no-room');
  stage.groundSpace.mockImplementation((o: NativeRequest) =>
    o.internalFile === files[0] ? ('fits' as never) : 'no-room'
  );
  expect(groundPinSpace(stage as never, f.a, f.b)).toBe('fits');
});

test('the actual rival move picker excludes the same proven impossible grounded move', () => {
  const f = fixture();
  const rival = { ...f.a, team: 'rival', uid: 'rival', templateId: 'unknown', moves: [], styles: [] };
  const target = { ...f.b, team: 'player', uid: 'player', templateId: 'unknown', moves: [], styles: [] };
  const groundSpace = vi.fn(() => 'no-room' as const);
  const bout = { hasRopes: () => true, stage: { ring, groundSpace }, recentMoves: new Map(), totalTurns: 2 };
  const selected = Reflect.apply(pickRivalMove, undefined, [bout, rival, target]);
  expect(groundSpace).toHaveBeenCalled();
  expect(selected?.id).not.toBe('stomp');
});
