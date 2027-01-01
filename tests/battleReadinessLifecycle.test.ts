import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ALL_WRESTLER_LIST, WRESTLER_TEMPLATES } from '../src/data/roster';

const playSfx = vi.hoisted(() => vi.fn());
const waits = vi.hoisted(() => ({
  texture: [] as Array<{ key: string; resolve: () => void }>,
  frames: [] as Array<{ key: string; poses: number[]; resolve: () => void }>,
  texturesReady: [] as Array<{ keys: string[]; callback: () => void; cancel: ReturnType<typeof vi.fn> }>,
}));
const timing = vi.hoisted(() => ({
  walk: vi.fn((..._args: unknown[]) => Promise.resolve()),
  say: vi.fn((..._args: unknown[]) => Promise.resolve()),
  wait: vi.fn((..._args: unknown[]) => Promise.resolve()),
  tween: vi.fn((..._args: unknown[]) => Promise.resolve()),
}));

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx } }));
vi.mock('../src/systems/characterRenderer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/systems/characterRenderer')>()),
  ensureWrestlerTexture: vi.fn(),
  waitForWrestlerTexture: (key: string) => new Promise<void>((resolve) => waits.texture.push({ key, resolve })),
  waitForWrestlerFrames: (key: string, poses: Iterable<number>) =>
    new Promise<void>((resolve) => waits.frames.push({ key, poses: [...poses], resolve })),
  whenWrestlerTexturesReady: (keys: Iterable<string>, callback: () => void) => {
    const cancel = vi.fn();
    waits.texturesReady.push({ keys: [...keys], callback, cancel });
    return cancel;
  },
}));
vi.mock('../src/systems/relationships', () => ({ recordOverworldAssist: vi.fn() }));
vi.mock('../src/systems/gameState', () => ({
  gameState: { data: { rosterIds: ['w_1'], champion: false } },
}));
vi.mock('../src/scenes/battle/effects', () => ({
  flashDamage: vi.fn(),
  say: (...args: unknown[]) => timing.say(...args),
  showFloatingText: vi.fn(),
  spawnImpactBurst: vi.fn(),
}));
vi.mock('../src/scenes/battle/posing', () => ({ applyUnitFacing: vi.fn(), setIdleExpression: vi.fn() }));
vi.mock('../src/scenes/battle/timing', () => ({
  tween: (...args: unknown[]) => timing.tween(...args),
  wait: (...args: unknown[]) => timing.wait(...args),
  walk: (...args: unknown[]) => timing.walk(...args),
}));
vi.mock('../src/scenes/battle/falls', () => ({ addCrowdHype: vi.fn() }));
vi.mock('../src/scenes/battle/standing', () => ({ canBeHit: (u: { down: boolean; ko: boolean }) => !u.down && !u.ko }));

import { POSE } from '../src/systems/paperDoll';
import { runIn } from '../src/scenes/battle/runIn';
import { ringBellWhenReady, type BellBout } from '../src/scenes/battle/bell';

const [friend, enemy] = ALL_WRESTLER_LIST.map((w) => w.id);
const who = WRESTLER_TEMPLATES[friend];

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function chainable() {
  const sprite: Record<string, unknown> = {
    active: true,
    originY: 1,
    scaleY: 1,
    frames: [] as number[],
  };
  for (const name of ['setOrigin', 'setScale', 'setFlipX', 'setDepth', 'setPosition', 'setAlpha']) {
    sprite[name] = () => sprite;
  }
  sprite.setFrame = (frame: number) => {
    (sprite.frames as number[]).push(frame);
    return sprite;
  };
  sprite.destroy = vi.fn();
  return sprite;
}

function makeRunInBout() {
  const victimSprite = chainable();
  const runInSprite = chainable();
  const man = (templateId: string) => ({
    templateId,
    spriteKey: templateId,
    down: false,
    ko: false,
    onApron: false,
    activeSlot: 0,
    visibleHeight: 100,
    homeX: 100,
    homeY: 200,
    maxHp: 100,
    hp: 100,
    stance: 'up',
    sprite: victimSprite,
  });
  const victim = man(enemy);
  const bout = {
    phase: 'player_menu',
    logText: '',
    players: [man(friend)],
    rivals: [victim],
    match: { id: 'old' },
    matchToken: {},
    scale: { width: 390 },
    add: { sprite: vi.fn(() => runInSprite) },
    cameras: { main: { shake: vi.fn() } },
    stage: { focus: vi.fn() },
    emitSnapshot: vi.fn(),
    startTurns: vi.fn(),
    phaserScene: { scene: { isActive: () => true } },
  };
  return { bout, victim, runInSprite };
}

function makeBellBout(over: Partial<BellBout> = {}) {
  const delayed: Array<{ ms: number; callback: () => void }> = [];
  const bout: BellBout = {
    match: { id: 'm' },
    matchToken: {},
    phase: 'intro',
    matchStarting: false,
    scene: { isActive: () => true },
    time: {
      delayedCall: vi.fn((ms: number, callback: () => void) => {
        delayed.push({ ms, callback });
      }),
    },
    players: [{ spriteKey: 'a' }],
    rivals: [{ spriteKey: 'b' }],
    emitSnapshot: vi.fn(),
    startTurns: vi.fn(),
    cancelBellWait: vi.fn(),
    ...over,
  };
  return { bout, delayed };
}

beforeEach(() => {
  waits.texture.length = 0;
  waits.frames.length = 0;
  waits.texturesReady.length = 0;
  playSfx.mockClear();
  for (const fn of Object.values(timing)) {
    fn.mockReset();
    fn.mockImplementation((..._args: unknown[]) => Promise.resolve());
  }
});

describe('run-in waits for painted poses and current match before acting', () => {
  it('waits for the ambusher walk/idle/wind-up/clothesline frames and victim hurt frame before spawning', async () => {
    const { bout, victim } = makeRunInBout();
    void runIn(bout as never, { words: 'why', log: 'log' }, who, victim as never);
    await flush();
    expect(waits.texture).toHaveLength(1);
    expect(waits.frames).toHaveLength(0);
    expect(bout.add.sprite).not.toHaveBeenCalled();

    waits.texture.shift()!.resolve();
    await flush();
    expect(waits.frames).toHaveLength(1);
    expect(waits.frames[0].key).toBe(who.spriteKey);
    expect(waits.frames[0].poses).toEqual(
      expect.arrayContaining([POSE.WALK_1, POSE.IDLE, POSE.WIND_UP, POSE.CLOTHESLINE])
    );
    expect(bout.add.sprite).not.toHaveBeenCalled();

    waits.frames.shift()!.resolve();
    await flush();
    expect(waits.frames).toHaveLength(1);
    expect(waits.frames[0].key).toBe(victim.spriteKey);
    expect(waits.frames[0].poses).toEqual([POSE.HURT]);
    expect(bout.add.sprite).not.toHaveBeenCalled();

    waits.frames.shift()!.resolve();
    await flush();
    expect(bout.add.sprite).toHaveBeenCalledTimes(1);
    expect(victim.hp).toBeLessThan(100);
    expect(bout.startTurns).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the match is replaced, shut down or re-entered while waiting for frames', async () => {
    for (const invalidate of [
      (b: ReturnType<typeof makeRunInBout>['bout']) => {
        b.match = { id: 'new' };
      },
      (b: ReturnType<typeof makeRunInBout>['bout']) => {
        b.matchToken = {};
      },
      (b: ReturnType<typeof makeRunInBout>['bout']) => {
        b.phaserScene.scene.isActive = () => false;
      },
    ]) {
      const { bout, victim } = makeRunInBout();
      void runIn(bout as never, { words: 'why', log: 'log' }, who, victim as never);
      await flush();
      waits.texture.shift()!.resolve();
      await flush();
      expect(waits.frames).toHaveLength(1);
      invalidate(bout);
      waits.frames.shift()!.resolve();
      await flush();
      expect(bout.add.sprite).not.toHaveBeenCalled();
      expect(victim.hp).toBe(100);
      expect(bout.startTurns).not.toHaveBeenCalled();
      expect(bout.emitSnapshot).not.toHaveBeenCalled();
      waits.frames.length = 0;
    }
  });

  it('destroys the run-in sprite without damage or turn start if the match changes mid-run-in', async () => {
    const { bout, victim, runInSprite } = makeRunInBout();
    let releaseWalk: () => void = () => {};
    timing.walk.mockImplementationOnce(() => new Promise<void>((resolve) => (releaseWalk = resolve)));
    void runIn(bout as never, { words: 'why', log: 'log' }, who, victim as never);
    await flush();
    waits.texture.shift()!.resolve();
    await flush();
    waits.frames.shift()!.resolve();
    await flush();
    waits.frames.shift()!.resolve();
    await flush();
    expect(bout.add.sprite).toHaveBeenCalledTimes(1);
    expect(timing.walk).toHaveBeenCalledTimes(1);

    bout.matchToken = {};
    releaseWalk();
    await flush();
    expect(runInSprite.destroy).toHaveBeenCalled();
    expect(victim.hp).toBe(100);
    expect(bout.startTurns).not.toHaveBeenCalled();
    expect(timing.say).not.toHaveBeenCalled();
  });
});

describe('bell waits for current match sheets and generation', () => {
  it('does not ring or start turns when the match token changes before sheets are ready', () => {
    const { bout } = makeBellBout();
    ringBellWhenReady(bout);
    expect(waits.texturesReady).toHaveLength(1);
    expect(waits.texturesReady[0].keys).toEqual(['a', 'b']);
    expect(bout.phase).toBe('animating');
    expect(bout.matchStarting).toBe(false);
    bout.matchToken = {};
    waits.texturesReady[0].callback();
    expect(playSfx).not.toHaveBeenCalledWith('sfx_bell');
    expect(bout.emitSnapshot).not.toHaveBeenCalled();
    expect(bout.time.delayedCall).not.toHaveBeenCalled();
    expect(bout.startTurns).not.toHaveBeenCalled();
  });

  it('does not ring after shutdown or a match replacement', () => {
    for (const invalidate of [
      (b: BellBout) => {
        b.match = { id: 'new' };
      },
      (b: BellBout) => {
        b.scene = { isActive: () => false };
      },
      (b: BellBout) => {
        b.phase = 'intro';
      },
    ]) {
      const { bout } = makeBellBout();
      ringBellWhenReady(bout);
      invalidate(bout);
      waits.texturesReady.shift()!.callback();
      expect(playSfx).not.toHaveBeenCalledWith('sfx_bell');
      expect(bout.time.delayedCall).not.toHaveBeenCalled();
      expect(bout.startTurns).not.toHaveBeenCalled();
    }
  });

  it('rings only for the current match, and skips turn start if the match changes during the bell delay', () => {
    const { bout, delayed } = makeBellBout();
    ringBellWhenReady(bout);
    waits.texturesReady[0].callback();
    expect(playSfx).toHaveBeenCalledWith('sfx_bell');
    expect(bout.emitSnapshot).toHaveBeenCalledTimes(1);
    expect(delayed).toHaveLength(1);
    expect(delayed[0].ms).toBe(800);
    expect(bout.matchStarting).toBe(true);
    expect(bout.logText).toBe('The bell has rung.');
    expect(bout.startTurns).not.toHaveBeenCalled();

    bout.matchToken = {};
    delayed[0].callback();
    expect(bout.startTurns).not.toHaveBeenCalled();
  });

  it('shows one visual start cue before turns and clears it before the first turn', () => {
    const { bout, delayed } = makeBellBout();
    ringBellWhenReady(bout);
    waits.texturesReady[0].callback();
    expect(bout.matchStarting).toBe(true);
    ringBellWhenReady(bout);
    expect(waits.texturesReady).toHaveLength(1);
    expect(bout.startTurns).not.toHaveBeenCalled();
    delayed[0].callback();
    expect(bout.matchStarting).toBe(false);
    expect(bout.emitSnapshot).toHaveBeenCalledTimes(2);
    expect(bout.startTurns).toHaveBeenCalledTimes(1);
    delayed[0].callback();
    expect(bout.startTurns).toHaveBeenCalledTimes(1);
  });

  it('waits for the optional greeting before the start cue and ignores a second bell request', async () => {
    const { bout, delayed } = makeBellBout();
    let finish: (played: boolean) => void = () => {};
    const greet = vi.fn(() => new Promise<boolean>((resolve) => (finish = resolve)));
    ringBellWhenReady(bout, greet);
    expect(greet).not.toHaveBeenCalled();
    waits.texturesReady[0].callback();
    expect(greet).toHaveBeenCalledTimes(1);
    ringBellWhenReady(bout);
    expect(delayed).toHaveLength(0);
    expect(bout.startTurns).not.toHaveBeenCalled();
    finish(true);
    await flush();
    expect(bout.matchStarting).toBe(true);
    expect(delayed).toHaveLength(1);
    delayed[0].callback();
    expect(bout.startTurns).toHaveBeenCalledTimes(1);
  });

  it('does not ring an old match after a greeting finishes', async () => {
    const { bout, delayed } = makeBellBout();
    ringBellWhenReady(bout, () => Promise.resolve(true));
    waits.texturesReady[0].callback();
    bout.matchToken = {};
    await flush();
    expect(delayed).toHaveLength(0);
    expect(playSfx).not.toHaveBeenCalled();
  });

  it('rings normally if an optional greeting cannot fit', async () => {
    const { bout, delayed } = makeBellBout();
    ringBellWhenReady(bout, () => Promise.resolve(false));
    waits.texturesReady[0].callback();
    await flush();
    expect(bout.matchStarting).toBe(true);
    delayed[0].callback();
    expect(bout.startTurns).toHaveBeenCalledTimes(1);
  });

  it('does not ring when the phase is no longer intro', () => {
    const { bout } = makeBellBout({ phase: 'animating' });
    ringBellWhenReady(bout);
    expect(waits.texturesReady).toHaveLength(0);
    expect(bout.cancelBellWait).not.toHaveBeenCalled();
  });
});
