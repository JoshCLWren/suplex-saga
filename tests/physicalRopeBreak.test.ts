import { expect, test, vi } from 'vitest';
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: vi.fn() } }));
vi.mock('../src/scenes/battle/effects', () => ({ showFloatingText: vi.fn(), mouthOff: vi.fn(), say: vi.fn() }));
vi.mock('../src/scenes/battle/timing', () => ({ wait: vi.fn(async () => {}), tween: vi.fn(async () => {}) }));
vi.mock('../src/scenes/battle/falls', () => ({ recordFall: vi.fn(), addCrowdHype: vi.fn(), getBackUp: vi.fn() }));

import { executePin } from '../src/scenes/battle/pins';
import { submit, wrench } from '../src/scenes/battle/submissions';
import { physicalRopeBreak } from '../src/scenes/battle/holdLock';
import { recordFall } from '../src/scenes/battle/falls';
import { rememberNativeRopeContact } from '../src/scenes/stage/nativeRopeContact';
import { REF } from '../src/data/refereeAsset';
import { PIN_STAMINA } from '../src/scenes/battle/tuning';
import type { PairScene } from '../src/scenes/three/pairRenderer';
import type { CombatUnit } from '../src/scenes/battle/types';
import type { PlayOptions, RingGeometry } from '../src/scenes/stage/types';
import type { Capsule } from '../src/data/moveFile/clipping';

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
const shape: Capsule = { who: 'defender', part: 'head', start: [0, 0.3, 0], end: [0, 0.4, 0], radius: 0.15 };
const scene = { file: { held: 1000 }, capsulesAt: () => [shape] } as unknown as PairScene;
const mark = (o: PlayOptions) =>
  rememberNativeRopeContact(o, scene, { origin: 14, floor: 200, metre: 100, dir: 1 }, ring);
function fixture() {
  const attacker = {
    uid: 'a',
    name: 'Holder',
    team: 'player',
    spatialContinuity: true,
    stance: 'up',
    sta: 84,
    maxSta: 100,
    hp: 90,
    maxHp: 100,
    activeSlot: 0,
    sprite: { x: 100, y: 200, flipX: false },
    homeX: 100,
    homeY: 200,
    visibleHeight: 120,
  };
  const target = {
    uid: 'b',
    name: 'Receiver',
    team: 'rival',
    spatialContinuity: true,
    stance: 'down',
    sta: 0,
    maxSta: 100,
    hp: 0,
    maxHp: 100,
    down: true,
    outCold: true,
    held: true,
    activeSlot: 0,
    sprite: { x: 14, y: 200, flipX: true },
    homeX: 14,
    homeY: 200,
    visibleHeight: 120,
    lieFace: 'up',
  };
  const logs: string[] = [];
  const bout = {
    players: [attacker],
    rivals: [target],
    match: {},
    hasRopes: () => true,
    outside: new Set<string>(),
    hold: null as unknown,
    logText: '',
    phase: 'animating',
    finishTurn: vi.fn(),
    emitSnapshot: vi.fn(() => logs.push(bout.logText)),
    stage: {
      play: vi.fn(async (o: PlayOptions) => {
        mark(o);
        return true;
      }),
      unlock: vi.fn(async () => {}),
      focus: vi.fn(),
      refereeHome: vi.fn(),
      refereeShows: vi.fn(),
    },
  };
  return { attacker, target, bout, logs };
}

test('physical native cover at the rope is broken before any count or fall, charged only once', async () => {
  vi.clearAllMocks();
  const f = fixture();
  await Reflect.apply(executePin, undefined, [f.bout, f.attacker, f.target]);
  expect(f.attacker.sta).toBe(84 - PIN_STAMINA);
  expect(f.bout.stage.unlock).toHaveBeenCalledOnce();
  expect(f.bout.stage.refereeShows).toHaveBeenCalledWith(REF.WAVE);
  expect(f.logs.some((s) => s.includes('ROPE BREAK'))).toBe(true);
  expect(f.logs.some((s) => s.includes('ONE!'))).toBe(false);
  expect(recordFall).not.toHaveBeenCalled();
  expect(f.bout.finishTurn).toHaveBeenCalledExactlyOnceWith(f.attacker);
  expect(f.target.sprite).toMatchObject({ x: 14, y: 200 });
  expect(f.target.hp).toBe(0);
});

test.each([submit, wrench])(
  'a held receiver at the rope is released before further submission resolution',
  async (action) => {
    vi.clearAllMocks();
    const f = fixture();
    // The stage marker is the actual held-key verdict. The fixture excludes
    // rendered sprites when testing the release sequence/one-time accounting.
    const by = { ...f.attacker, sprite: undefined };
    const on = { ...f.target, sprite: undefined };
    const move = {
      id: 'camel_clutch',
      group: 'hold',
      keys: [{ d: { p: 'onbelly' } }],
      rules: { leaves: 'down', foe: ['down'] },
    };
    f.bout.hold = { by, on, move, name: 'Camel Clutch' };
    mark({ attacker: by, target: on, move, outcome: 'land' } as unknown as PlayOptions);
    expect(physicalRopeBreak(f.bout, by as unknown as CombatUnit, on as unknown as CombatUnit, 'camel_clutch')).toBe(
      true
    );
    expect(
      physicalRopeBreak(
        { ...f.bout, match: { isHardcore: true } },
        by as unknown as CombatUnit,
        on as unknown as CombatUnit,
        'camel_clutch'
      )
    ).toBe(false);
    Reflect.apply(action, undefined, [f.bout, 'passes out']);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(f.bout.hold).toBeNull();
    expect(on.held).toBe(false);
    expect(on.hp).toBe(0);
    expect(by.sta).toBe(84);
    expect(recordFall).not.toHaveBeenCalled();
    expect(f.bout.finishTurn).toHaveBeenCalledExactlyOnceWith(by);
  }
);
