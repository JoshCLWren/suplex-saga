import { expect, it, vi } from 'vitest';
vi.mock('phaser', () => ({ default: {} }));
import { takeTurnWith } from '../src/scenes/battle/actions';

it('keeps the same player action menu when a physical ring preflight refuses an ordinary move', async () => {
  const bout = {
    phase: 'animating',
    totalOffensiveMoves: 3,
    stage: { focus: vi.fn(), refereeHome: vi.fn() },
    performMove: vi.fn(async () => 'no-room'),
    emitSnapshot: vi.fn(),
    finishTurn: vi.fn(),
  };
  const player = { team: 'player' };
  const target = { climbing: false };
  await Reflect.apply(takeTurnWith, undefined, [bout, player, target, { id: 'snap_suplex' }]);
  expect(bout.phase).toBe('player_menu');
  expect(bout.totalOffensiveMoves).toBe(2);
  expect(bout.finishTurn).not.toHaveBeenCalled();
  expect(bout.emitSnapshot).toHaveBeenCalledTimes(1);
  expect(bout.stage.focus).toHaveBeenCalledWith(null);
});

it.each([true, false])('a played attack (%s hit) completes the existing turn only once', async (played) => {
  const bout = {
    phase: 'animating',
    totalOffensiveMoves: 3,
    performMove: vi.fn(async () => played),
    finishTurn: vi.fn(),
    match: { isGauntlet: false },
  };
  const player = { team: 'player' };
  const target = { climbing: false };
  await Reflect.apply(takeTurnWith, undefined, [
    bout,
    player,
    target,
    { id: 'quick_jabs', group: 'strike', rules: { stamina: 4 } },
  ]);
  expect(bout.performMove).toHaveBeenCalledTimes(1);
  expect(bout.finishTurn).toHaveBeenCalledExactlyOnceWith(player);
  expect(bout.totalOffensiveMoves).toBe(3);
});

it.each([0, 4])('only a positive ordinary stamina cost can continue a paid turn (%s)', async (stamina) => {
  for (const team of ['player', 'rival']) {
    const bout = {
      phase: 'animating',
      totalOffensiveMoves: 1,
      performMove: vi.fn(async () => true),
      finishTurn: vi.fn(),
      resumePaidAction: vi.fn(),
      match: { isGauntlet: false },
    };
    const attacker = { team, turnStamina: { initial: 32, remaining: 32 - stamina } };
    const target = { climbing: false };
    await Reflect.apply(takeTurnWith, undefined, [
      bout,
      attacker,
      target,
      { id: 'imported-test-strike', group: 'strike', rules: { stamina } },
    ]);
    expect(bout.performMove).toHaveBeenCalledTimes(1);
    if (stamina === 0) {
      expect(bout.finishTurn).toHaveBeenCalledExactlyOnceWith(attacker);
      expect(bout.resumePaidAction).not.toHaveBeenCalled();
    } else {
      expect(bout.resumePaidAction).toHaveBeenCalledExactlyOnceWith(attacker);
      expect(bout.finishTurn).not.toHaveBeenCalled();
    }
  }
});
