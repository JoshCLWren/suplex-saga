import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/scenes/battle/effects', () => ({ showFloatingText: vi.fn() }));
vi.mock('../src/scenes/battle/falls', () => ({ recordFall: vi.fn() }));
import { recordFall } from '../src/scenes/battle/falls';
import { releaseHold } from '../src/scenes/battle/holdLock';
import { letGo, rivalHoldTurn, submit, switchHold } from '../src/scenes/battle/submissions';

function fixture() {
  let resolve = () => {};
  const pending = new Promise<void>((done) => {
    resolve = done;
  });
  const by = { name: 'Holder', team: 'rival', stance: 'up', sta: 80, homeX: 220 };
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
  const move = { id: 'old_hold', keys: [{ d: { p: 'onbelly' } }], rules: { leaves: 'down' } };
  const callbacks: { ms: number; run: () => void }[] = [];
  const bout = {
    hold: { by, on, name: 'Test Hold', move },
    logText: '',
    stage: { unlock: vi.fn((fast = false) => (fast ? undefined : pending)), strain: vi.fn() },
    time: { delayedCall: vi.fn((ms: number, run: () => void) => callbacks.push({ ms, run })) },
    emitSnapshot: vi.fn(),
    advanceTurn: vi.fn(),
    finishTurn: vi.fn(),
    takeTurnWith: vi.fn(),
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
    expect(recordFall).toHaveBeenCalledOnce();
    expect(f.callbacks.map((x) => x.ms)).toEqual([1300, 500]);
    f.callbacks[1].run();
    expect(f.bout.finishTurn).toHaveBeenCalledExactlyOnceWith(f.by);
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
