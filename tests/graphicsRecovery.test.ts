import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BattleGraphicsGate } from '../src/scenes/battle/graphicsGate';
import { ModelMoves } from '../src/scenes/stage/modelMove';

const graphics = vi.hoisted(() => ({ available: true }));
vi.mock('../src/scenes/three/pairRenderer', async (original) => ({
  ...(await original<typeof import('../src/scenes/three/pairRenderer')>()),
  pairGraphicsAvailable: () => graphics.available,
}));

describe('lost 3D graphics never silently finishes gameplay', () => {
  beforeEach(() => {
    graphics.available = true;
  });

  it('pauses all bout timers and restores their actual prior state exactly once', () => {
    const gate = new BattleGraphicsGate();
    const bout = { phase: 'animating', time: { paused: false }, tweens: { paused: true }, emitSnapshot: vi.fn() };
    expect(gate.sync(bout, false)).toBe(false);
    expect(gate.waiting).toBe(true);
    expect(bout.time.paused).toBe(true);
    expect(bout.tweens.paused).toBe(true);
    gate.sync(bout, false);
    expect(bout.emitSnapshot).toHaveBeenCalledTimes(1);
    expect(gate.sync(bout, true)).toBe(true);
    expect(gate.waiting).toBe(false);
    expect(bout.time.paused).toBe(false);
    expect(bout.tweens.paused).toBe(true);
    expect(bout.emitSnapshot).toHaveBeenCalledTimes(2);
  });

  it('drops the old pause at shutdown without another result, menu or turn callback', () => {
    const gate = new BattleGraphicsGate();
    const bout = { phase: 'animating', time: { paused: false }, tweens: { paused: false }, emitSnapshot: vi.fn() };
    gate.sync(bout, false);
    gate.clear(bout);
    expect(gate.waiting).toBe(false);
    expect(bout.time.paused).toBe(false);
    expect(bout.tweens.paused).toBe(false);
    expect(bout.emitSnapshot).toHaveBeenCalledTimes(1);
    gate.clear(bout);
    expect(gate.sync({ ...bout, phase: 'victory' }, false)).toBe(true);
  });

  it('does not advance the clip, pay impact, or settle while the context is lost, then resumes once restored', () => {
    const impact = vi.fn();
    const resolve = vi.fn();
    const run = {
      o: { outcome: 'land', move: { group: 'strike', rules: { power: 1 } }, onImpact: impact },
      scene: { length: 500, keys: [100, 250, 500], file: { sound: 'hit', impact: 250 } },
      hips: { b: 1 },
      origin: 0,
      dir: 1,
      metre: 100,
      floor: 100,
      ms: 0,
      clip: 100,
      impact: 250,
      landed: false,
      freeze: 0,
      blocked: 0,
      resolve,
    };
    const stage = {
      now: run,
      held: null,
      approach: vi.fn(() => false),
      show: vi.fn(() => true),
      finish: vi.fn(),
      hit: Reflect.get(ModelMoves.prototype, 'hit'),
    };
    const tick = (dt: number) => Reflect.apply(ModelMoves.prototype.update, stage, [dt, { focus: vi.fn() }]);
    graphics.available = false;
    for (let i = 0; i < 8; i++) tick(250);
    expect(run.clip).toBe(100);
    expect(stage.show).not.toHaveBeenCalled();
    expect(impact).not.toHaveBeenCalled();
    expect(resolve).not.toHaveBeenCalled();
    graphics.available = true;
    tick(250);
    expect(run.clip).toBe(250);
    expect(impact).toHaveBeenCalledTimes(1);
    while (stage.now) tick(250);
    expect(resolve).toHaveBeenCalledTimes(1);
    expect(impact).toHaveBeenCalledTimes(1);
  });

  it('rolls back the unshown time and prevents impact if context disappears during that draw', () => {
    const impact = vi.fn();
    const run = {
      o: { outcome: 'land', move: { group: 'strike', rules: { power: 1 } }, onImpact: impact },
      scene: { length: 500, keys: [100, 250, 500], file: { sound: 'hit', impact: 250 } },
      hips: { b: 1 },
      origin: 0,
      dir: 1,
      metre: 100,
      floor: 100,
      ms: 0,
      clip: 100,
      impact: 250,
      landed: false,
      freeze: 0,
      blocked: 0,
      resolve: vi.fn(),
    };
    const stage = {
      now: run,
      held: null,
      approach: vi.fn(() => false),
      show: vi.fn(() => {
        graphics.available = false;
        return false;
      }),
      hit: Reflect.get(ModelMoves.prototype, 'hit'),
    };
    Reflect.apply(ModelMoves.prototype.update, stage, [250, { focus: vi.fn() }]);
    expect(run.clip).toBe(100);
    expect(run.landed).toBe(false);
    expect(impact).not.toHaveBeenCalled();
    expect(run.resolve).not.toHaveBeenCalled();
  });
});
