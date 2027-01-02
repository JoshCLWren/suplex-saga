import { expect, test, vi } from 'vitest';
import { BattleDebugTrail, currentBattleDebug } from '../src/scenes/stage/battleDebug';
import type { PlayOptions } from '../src/scenes/stage/types';
import type { CombatUnit } from '../src/scenes/battle/types';

function actor(name: string): CombatUnit {
  return {
    uid: name,
    name,
    appearance: { model: name },
    team: 'player',
    stance: 'up',
    sta: 90,
    hp: 80,
    turnStamina: { initial: 30, remaining: 20 },
    homeX: 1,
    homeY: 2,
    sprite: {
      x: 3,
      y: 4,
      frame: { name: 'idle' },
      flipX: false,
      visible: true,
      alpha: 1,
      depth: 10,
      scaleX: 1,
      scaleY: 1,
    },
  } as unknown as CombatUnit;
}
test('records actual stage callbacks and settlement while preserving original callbacks and returning copies', async () => {
  let n = 0;
  const trail = new BattleDebugTrail(() => n++);
  const a = actor('a'),
    b = actor('b'),
    onImpact = vi.fn(),
    onWhiff = vi.fn();
  const opts = {
    attacker: a,
    target: b,
    move: { id: 'quick_jabs' },
    outcome: 'land',
    onImpact,
    onWhiff,
  } as unknown as PlayOptions;
  expect(
    await trail.play(opts, undefined, async (o) => {
      expect(o).not.toBe(opts);
      o.onImpact('hit', true, 7, 9);
      b.hp = 51;
      b.stance = 'down';
      b.sprite!.y = 42;
      return true;
    })
  ).toBe(true);
  expect(onImpact).toHaveBeenCalledOnce();
  const got = trail.read();
  expect(got.map((e) => e.kind)).toEqual(['start', 'impact', 'settled']);
  expect(got[2].receiver).toMatchObject({ hp: 51, stance: 'down', sprite: { y: 42 } });
  got[2].receiver.turnStamina!.remaining = 0;
  expect(trail.read()[2].receiver.turnStamina?.remaining).toBe(20);
  expect(b.turnStamina?.remaining).toBe(20);
  for (let i = 0; i < 7; i++)
    await trail.play({ ...opts, outcome: 'block' }, undefined, async (o) => {
      o.onWhiff?.();
      return true;
    });
  expect(onWhiff).toHaveBeenCalledTimes(7);
  expect(trail.read()).toHaveLength(12);
  expect(trail.read().at(-1)?.kind).toBe('settled');
  await trail.play(opts, undefined, async () => 'no-room');
  expect(trail.read().at(-1)?.kind).toBe('refused');
  expect(currentBattleDebug(undefined)).toBeNull();
});
