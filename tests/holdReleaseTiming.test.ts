import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/scenes/battle/effects', () => ({ showFloatingText: vi.fn() }));
vi.mock('../src/scenes/battle/falls', () => ({ recordFall: vi.fn() }));
import { recordFall } from '../src/scenes/battle/falls';
import { releaseHold } from '../src/scenes/battle/holdLock';
import { getMenu } from '../src/scenes/battle/menu';
import { escape, letGo, rivalHoldTurn, submit, switchHold, wrench } from '../src/scenes/battle/submissions';

import { POSE } from '../src/systems/paperDoll';
import { HOLD_COST } from '../src/systems/holds';
import { type MoveSpec } from '../src/data/moves';
import { matchFiles, matchSpec } from '../src/data/moveFile/catalogue';
import camel from '../moves/camel_clutch.json';
import crab from '../moves/ironjaw_boston_crab.json';
import sleeper from '../moves/midnight_sleeper.json';

function fixture() {
  let resolve = () => {};
  const pending = new Promise<void>((done) => {
    resolve = done;
  });
  const by = {
    name: 'Holder',
    team: 'rival',
    stance: 'up',
    sta: 80,
    homeX: 220,
  };
  const on = {
    name: 'Victim',
    team: 'player',
    stance: 'down',
    held: true,
    homeX: 100,
    homeY: 440,
    visibleHeight: 115,
    lieFace: 'up',
  };
  const move = {
    id: 'old_hold',
    group: 'hold',
    keys: [{ d: { p: 'onbelly' } }],
    rules: { leaves: 'down', foe: ['down'] },
  };
  const callbacks: { ms: number; run: () => void }[] = [];
  const bout = {
    hold: { by, on, name: 'Test Hold', move },
    logText: '',
    phase: 'animating',
    stage: {
      unlock: vi.fn((fast = false) => (fast ? undefined : pending)),
      strain: vi.fn(),
      refereeShows: vi.fn(),
    },
    time: {
      delayedCall: vi.fn((ms: number, run: () => void) => callbacks.push({ ms, run })),
    },
    emitSnapshot: vi.fn(),
    advanceTurn: vi.fn(),
    finishTurn: vi.fn(),
    takeTurnWith:
      vi.fn<
        (
          _actor: { stance: string },
          _opponent: { stance: string },
          _selected: MoveSpec,
          _opts: { free: boolean }
        ) => void
      >(),
  };
  return { bout, by, on, move, callbacks, resolve };
}
const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};

describe('hold timing cannot advance a turn or start a counter during the native release', () => {
  it('let go clears the lock now, settles once after the tail, then schedules exactly one next turn', async () => {
    const f = fixture();
    Reflect.apply(letGo, undefined, [f.bout]);
    expect(f.bout.hold).toBeNull();
    expect(f.on.held).toBe(false);
    expect(f.on.lieFace).toBe('up');
    expect(f.bout.emitSnapshot).toHaveBeenCalledOnce();
    expect(f.callbacks).toHaveLength(0);
    f.resolve();
    await flush();
    expect(f.on.lieFace).toBe('down');
    expect(f.callbacks.map((x) => x.ms)).toEqual([700]);
    f.callbacks[0].run();
    expect(f.bout.advanceTurn).toHaveBeenCalledOnce();
  });

  it('switch and a rival teammate resume only after the same release promise, once each', async () => {
    const f = fixture();
    Reflect.apply(switchHold, undefined, [f.bout, f.move]);
    expect(f.by.sta).toBeLessThan(80);
    expect(f.bout.takeTurnWith).not.toHaveBeenCalled();
    f.resolve();
    await flush();
    expect(f.bout.takeTurnWith).toHaveBeenCalledExactlyOnceWith(f.by, f.on, f.move, { free: true });
    const g = fixture();
    const resume = vi.fn();
    expect(Reflect.apply(rivalHoldTurn, undefined, [g.bout, { team: 'rival' }, resume])).toBe(true);
    expect(resume).not.toHaveBeenCalled();
    g.resolve();
    await flush();
    expect(resume).toHaveBeenCalledOnce();
  });

  function reversalFixture(live = true, ready = true) {
    const f = fixture();
    const frames = () => ({
      active: true,
      visible: true,
      x: 200,
      y: 440,
      setAngle: vi.fn().mockReturnThis(),
      setFrame: vi.fn().mockReturnThis(),
      setFlipX: vi.fn().mockReturnThis(),
    });
    const onFrames = frames();
    const byFrames = frames();
    Object.assign(f.on, {
      sta: 100,
      maxSta: 120,
      hp: 90,
      maxHp: 120,
      styles: [],
      moves: [],
      templateId: 'unknown',
      sprite: live ? onFrames : undefined,
    });
    Object.assign(f.by, {
      maxSta: 120,
      hp: 90,
      maxHp: 120,
      styles: [],
      moves: [],
      templateId: 'unknown',
      sprite: live ? byFrames : undefined,
    });
    const one = matchFiles.put({ ...camel, status: ready ? 'ready' : 'draft' });
    const two = matchFiles.put({ ...crab, status: ready ? 'ready' : 'draft' });
    if (!one.ok || !two.ok) throw Error('source holds invalid');
    f.bout.hold.move = Object.assign(f.move, matchSpec(one.move));
    return { ...f, onFrames, byFrames };
  }
  const clearHolds = () => {
    matchFiles.remove(camel.id);
    matchFiles.remove(crab.id);
  };

  it('a successful reverse visibly rises and drops the former holder before a free floor-only authored counter', async () => {
    const f = reversalFixture();
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    try {
      Reflect.apply(escape, undefined, [f.bout, 'reverse']);
      f.callbacks[0].run();
      expect(f.bout.takeTurnWith).not.toHaveBeenCalled();
      f.resolve();
      await flush();
      expect(f.onFrames.setFrame).toHaveBeenLastCalledWith(POSE.SIT);
      expect(f.byFrames.setFrame).toHaveBeenLastCalledWith(POSE.HURT);
      expect(f.callbacks.map((x) => x.ms)).toEqual([850, 210]);
      expect(f.bout.takeTurnWith).not.toHaveBeenCalled();
      f.callbacks[1].run();
      await flush();
      expect(f.onFrames.setFrame).toHaveBeenLastCalledWith(POSE.STAND);
      expect(f.byFrames.setFrame).toHaveBeenLastCalledWith(POSE.FACE_DOWN);
      expect(f.by.stance).toBe('down');
      expect(f.bout.takeTurnWith).not.toHaveBeenCalled();
      f.callbacks[2].run();
      await flush();
      expect(f.bout.takeTurnWith).toHaveBeenCalledOnce();
      const [actor, opponent, selected, opts] = f.bout.takeTurnWith.mock.calls[0];
      expect(actor.stance).toBe('up');
      expect(selected.rules.foe).toContain(opponent.stance);
      expect(opts.free).toBe(true);
      expect(Reflect.get(f.on, 'sta')).toBe(100 - HOLD_COST.reverse);
      expect(f.by.sta).toBe(80);
      expect(Reflect.get(f.by, 'hp')).toBe(90);
      expect(f.bout.advanceTurn).not.toHaveBeenCalled();
    } finally {
      random.mockRestore();
      clearHolds();
    }
  });

  it.each([
    [false, true],
    [true, false],
  ])('no live actor or Ready counter (%s, %s) uses fall-and-release without a hidden free hit', async (live, ready) => {
    const f = reversalFixture(live, ready);
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    try {
      Reflect.apply(escape, undefined, [f.bout, 'reverse']);
      f.callbacks[0].run();
      f.resolve();
      await flush();
      if (live) {
        f.callbacks[1].run();
        await flush();
        f.callbacks[2].run();
        await flush();
      }
      expect(f.bout.takeTurnWith).not.toHaveBeenCalled();
      expect(f.by.stance).toBe('down');
      expect(f.on.stance).toBe('up');
      expect(f.callbacks.at(-1)?.ms).toBe(800);
      f.callbacks.at(-1)?.run();
      expect(f.bout.advanceTurn).toHaveBeenCalledOnce();
    } finally {
      random.mockRestore();
      clearHolds();
    }
  });

  it('a match ending during reverse settling cannot initiate a counter or advance another turn', async () => {
    const f = reversalFixture();
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    try {
      Reflect.apply(escape, undefined, [f.bout, 'reverse']);
      f.callbacks[0].run();
      f.resolve();
      await flush();
      f.bout.phase = 'ending';
      f.callbacks[1].run();
      await flush();
      expect(f.bout.takeTurnWith).not.toHaveBeenCalled();
      expect(f.bout.advanceTurn).not.toHaveBeenCalled();
      expect(f.callbacks).toHaveLength(2);
    } finally {
      random.mockRestore();
      clearHolds();
    }
  });

  it('the tap still happens while held and the fall and next turn wait for release', async () => {
    vi.mocked(recordFall).mockClear();
    const f = fixture();
    Reflect.apply(submit, undefined, [f.bout, 'taps out']);
    expect(f.bout.stage.strain).toHaveBeenCalledOnce();
    expect(f.bout.hold).not.toBeNull();
    expect(f.callbacks.map((x) => x.ms)).toEqual([1300]);
    f.callbacks[0].run();
    expect(f.bout.hold).toBeNull();
    expect(recordFall).not.toHaveBeenCalled();
    expect(f.callbacks).toHaveLength(1);
    f.resolve();
    await flush();
    expect(recordFall).toHaveBeenCalledExactlyOnceWith(
      f.bout,
      'rival',
      f.on,
      expect.stringContaining('tap out'),
      'tap',
      f.by
    );
    expect(f.callbacks.map((x) => x.ms)).toEqual([1300, 500]);
    f.callbacks[1].run();
    expect(f.bout.finishTurn).toHaveBeenCalledExactlyOnceWith(f.by);
  });

  it.each(['passes out', 'taps out'] as const)(
    'zero health overrides %s to technical stoppage before release',
    async (how) => {
      vi.mocked(recordFall).mockClear();
      const f = fixture();
      Object.assign(f.on, { hp: 0, outCold: false });
      Reflect.apply(submit, undefined, [f.bout, how]);
      expect(f.on).toMatchObject({ outCold: true });
      expect(f.bout.stage.strain).not.toHaveBeenCalled();
      expect(f.bout.stage.refereeShows).toHaveBeenCalledOnce();
      expect(f.bout.logText).toContain('PASSES OUT');
      expect(f.callbacks.map((x) => x.ms)).toEqual([1300]);
      f.callbacks[0].run();
      expect(f.bout.hold).toBeNull();
      expect(recordFall).not.toHaveBeenCalled();
      f.resolve();
      await flush();
      expect(recordFall).toHaveBeenCalledExactlyOnceWith(
        f.bout,
        'rival',
        f.on,
        expect.stringContaining('pass out'),
        'passout',
        f.by
      );
      f.callbacks[1].run();
      expect(f.bout.finishTurn).toHaveBeenCalledExactlyOnceWith(f.by);
    }
  );

  it('a fatal wrench spends its usual stamina and immediately stops without a conscious strain cycle', async () => {
    vi.mocked(recordFall).mockClear();
    const f = fixture();
    Object.assign(f.by, { styles: ['Submission'] });
    Object.assign(f.on, { hp: 1, maxHp: 100, sta: 50 });
    Object.assign(f.move.rules, { power: 1 });
    Object.assign(f.bout, { cameras: { main: { shake: vi.fn() } } });
    Reflect.apply(wrench, undefined, [f.bout]);
    expect(f.on).toMatchObject({ hp: 0, outCold: true });
    expect(f.by.sta).toBe(80 - HOLD_COST.wrench);
    expect(f.bout.stage.strain).not.toHaveBeenCalled();
    expect(f.bout.stage.refereeShows).toHaveBeenCalledOnce();
    expect(f.callbacks.map((x) => x.ms)).toEqual([1300]);
    f.callbacks[0].run();
    f.resolve();
    await flush();
    expect(recordFall).toHaveBeenCalledExactlyOnceWith(
      f.bout,
      'rival',
      f.on,
      expect.stringContaining('pass out'),
      'passout',
      f.by
    );
  });

  it('fast exceptional release settles immediately, without waiting for a scene to animate after a fall', async () => {
    const f = fixture();
    const done = Reflect.apply(releaseHold, undefined, [f.bout, undefined, true]);
    expect(f.bout.hold).toBeNull();
    expect(f.on.held).toBe(false);
    expect(f.on.lieFace).toBe('down');
    expect(f.bout.stage.unlock).toHaveBeenCalledExactlyOnceWith(true);
    await done;
  });
});

describe('held-to-held transitions use the completed release stance', () => {
  function switchingFixture(old: 'camel_clutch' | 'ironjaw_boston_crab' | 'midnight_sleeper') {
    const f = fixture();
    for (const data of [camel, crab, sleeper]) {
      const r = matchFiles.put(data);
      if (!r.ok) throw Error('Ready source hold invalid: ' + data.id);
    }
    const current = matchFiles.get(old);
    if (!current) throw Error('missing fixture hold');
    const active = { ...f.by, team: 'player', uid: 'holder', templateId: 'unknown', moves: [], momentum: 50 };
    const target = { ...f.on, team: 'rival', uid: 'victim', hp: 50, maxHp: 100 };
    const hold = { by: active, on: target, name: current.name, move: matchSpec(current) };
    return {
      ...f,
      by: active,
      on: target,
      bout: {
        ...f.bout,
        hold,
        phase: 'player_menu',
        activeUnitUid: active.uid,
        getUnit: (id: string) => (id === active.uid ? active : target),
      },
    };
  }
  const cleanup = () => [camel, crab, sleeper].forEach(({ id }) => matchFiles.remove(id));

  it('the actual Camel/Boston menu locks a rear-standing Sleeper switch but keeps a legal same-stance switch', () => {
    try {
      for (const [old, legal] of [
        ['camel_clutch', 'ironjaw_boston_crab'],
        ['ironjaw_boston_crab', 'camel_clutch'],
      ] as const) {
        const f = switchingFixture(old);
        const choices: ReturnType<typeof getMenu> = Reflect.apply(getMenu, undefined, [f.bout, f.on.uid]);
        expect(choices.find((c) => c.key === 'switch:midnight_sleeper')?.locked).toBe('Get behind him first');
        const allowed = choices.find((c) => c.key === 'switch:' + legal);
        expect(allowed).toBeDefined();
        expect(allowed?.locked).toBeUndefined();
        expect(choices.some((c) => c.key === 'letgo')).toBe(true);
      }
    } finally {
      cleanup();
    }
  });

  it('a stale or direct invalid switch does not spend stamina, release the old hold or start any native move', async () => {
    try {
      const f = switchingFixture('camel_clutch');
      const move = matchFiles.get('midnight_sleeper');
      if (!move) throw Error('missing Sleeper');
      const hold = f.bout.hold;
      Reflect.apply(switchHold, undefined, [f.bout, matchSpec(move)]);
      expect(f.by.sta).toBe(80);
      expect(f.bout.hold).toBe(hold);
      expect(f.bout.stage.unlock).not.toHaveBeenCalled();
      f.resolve();
      await flush();
      expect(f.bout.takeTurnWith).not.toHaveBeenCalled();
    } finally {
      cleanup();
    }
  });
  it('legal down hold switch pays only 16 once and waits for old native release', async () => {
    try {
      const f = switchingFixture('camel_clutch');
      const move = matchFiles.get('ironjaw_boston_crab');
      if (!move) throw Error('missing Boston Crab');
      const next = matchSpec(move);
      Reflect.apply(switchHold, undefined, [f.bout, next]);
      expect(f.by.sta).toBe(64);
      expect(f.bout.takeTurnWith).not.toHaveBeenCalled();
      f.resolve();
      await flush();
      expect(f.on.stance).toBe('down');
      expect(f.bout.takeTurnWith).toHaveBeenCalledExactlyOnceWith(f.by, f.on, next, { free: true });
    } finally {
      cleanup();
    }
  });
  it('Sleeper releases down and may switch into a down hold, but an unaffordable switch stays locked', () => {
    try {
      const f = switchingFixture('midnight_sleeper');
      const options = (): ReturnType<typeof getMenu> => Reflect.apply(getMenu, undefined, [f.bout, f.on.uid]);
      const legal = options().find((c) => c.key === 'switch:camel_clutch');
      expect(legal).toBeDefined();
      expect(legal?.locked).toBeUndefined();
      f.by.sta = 15;
      expect(options().find((c) => c.key === 'switch:camel_clutch')?.locked).toBe('Needs 16 stamina');
      const next = matchFiles.get('camel_clutch');
      if (!next) throw Error('missing Camel Clutch');
      Reflect.apply(switchHold, undefined, [f.bout, matchSpec(next)]);
      expect(f.by.sta).toBe(15);
      expect(f.bout.hold).not.toBeNull();
      expect(f.bout.stage.unlock).not.toHaveBeenCalled();
    } finally {
      cleanup();
    }
  });
});
