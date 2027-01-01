import { expect, it, vi } from 'vitest';
vi.mock('phaser', () => ({ default: {} }));
import { gymRecoverable, recoveryCost, recoveryQueue, recoverGymPosture } from '../src/scenes/battle/recovery';
import { POSE } from '../src/systems/paperDoll';

type Fighter = Parameters<typeof gymRecoverable>[0];
const fighter = (uid: string, patch: Partial<Fighter> = {}): Fighter => ({
  uid,
  hp: 80,
  maxHp: 100,
  sta: 60,
  maxSta: 100,
  stance: 'down',
  down: false,
  ko: false,
  spatialContinuity: true,
  ...patch,
});

it('races for initiative based on both health and stamina, in either casting', () => {
  for (const [a, b] of [
    ['player', 'rival'],
    ['rival', 'player'],
  ]) {
    expect(recoveryQueue([b], [fighter(a), fighter(b, { hp: 40, sta: 80 })], 1)).toEqual([a, b]);
    expect(recoveryQueue([a, b], [fighter(a, { sta: 20 }), fighter(b)], 1)).toEqual([b, a]);
  }
});
it('ties use existing queue order; only posture knockdowns in gym singles race', () => {
  expect(recoveryQueue(['b', 'a'], [fighter('a'), fighter('b')], 1)).toEqual(['b', 'a']);
  for (const patch of [{ down: true }, { spatialContinuity: false }, { ko: true }, { knockedOff: true }]) {
    expect(recoveryQueue(['a', 'b'], [fighter('a', patch), fighter('b')], 1)).toEqual(['a', 'b']);
  }
  expect(recoveryQueue(['a'], [fighter('a', { stance: 'up' }), fighter('b')], 1)).toEqual(['a']);
});
it('injury raises recovery cost; low stamina does not take priority over someone able to rise', () => {
  expect(recoveryCost(fighter('a', { hp: 100 }))).toBe(4);
  expect(recoveryCost(fighter('a', { hp: 1 }))).toBe(10);
  expect(recoveryQueue(['a', 'b'], [fighter('a', { sta: 0, hp: 50, maxSta: 2 }), fighter('b', { hp: 1 })], 1)).toEqual([
    'b',
    'a',
  ]);
});
function fixture(sta: number) {
  const callbacks: (() => void)[] = [];
  const sprite = { x: 123, y: 456, setFrame: vi.fn(), setAngle: vi.fn() };
  sprite.setFrame.mockReturnValue(sprite);
  sprite.setAngle.mockReturnValue(sprite);
  const u = { ...fighter('a', { sta }), sprite, lieFace: 'up' };
  const bout = {
    phase: 'animating',
    time: { delayedCall: (_ms: number, cb: () => void) => callbacks.push(cb) },
    emitSnapshot: vi.fn(),
  };
  return { u, bout, sprite, callbacks };
}
it('charges recovery once only after the final support pose without moving the ground anchor', async () => {
  const { u, bout, sprite, callbacks } = fixture(60);
  const pending = Reflect.apply(recoverGymPosture, undefined, [bout, u]);
  for (let i = 0; i < 3; i++) {
    expect(u.sta).toBe(60);
    callbacks.shift()?.();
    await Promise.resolve();
  }
  expect(await pending).toBe(true);
  expect(u.stance).toBe('up');
  expect(u.sta).toBe(55);
  expect(sprite.setFrame).toHaveBeenCalledWith(POSE.SIT);
  expect(sprite.x).toBe(123);
  expect(sprite.y).toBe(456);
  expect(await Reflect.apply(recoverGymPosture, undefined, [bout, u])).toBe(false);
  expect(u.sta).toBe(55);
});
it('interrupted and unaffordable recovery never spends stamina or stands a wrestler up', async () => {
  const interrupted = fixture(60);
  const pending = Reflect.apply(recoverGymPosture, undefined, [interrupted.bout, interrupted.u]);
  interrupted.u.ko = true;
  interrupted.callbacks.shift()?.();
  expect(await pending).toBe(false);
  expect(interrupted.u.sta).toBe(60);
  expect(interrupted.u.stance).toBe('down');
  const exhausted = fixture(1);
  expect(await Reflect.apply(recoverGymPosture, undefined, [exhausted.bout, exhausted.u])).toBe(false);
  expect(exhausted.u.sta).toBe(1);
  expect(exhausted.u.stance).toBe('down');
});

it('successive double knockdowns cannot reclaim repeated initiative within one exchange', () => {
  const pair = [fighter('a'), fighter('b', { hp: 30, sta: 30 })];
  const first = recoveryQueue(['b'], pair, 1);
  expect(first).toEqual(['a', 'b']);
  expect(recoveryQueue(first.slice(1), pair, 2)).toEqual(['b']);
  expect(recoveryQueue(['b'], pair, 1, true)).toEqual(['b']);
  expect(recoveryQueue(['b'], [fighter('a'), fighter('b', { hp: 0 })], 1)).toEqual(['b']);
});
