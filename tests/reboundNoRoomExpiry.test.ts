import { expect, it, vi } from 'vitest';
vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/scenes/battle/basicTurns', async (given) => ({
  ...(await given<typeof import('../src/scenes/battle/basicTurns')>()),
  rest: vi.fn(),
}));
import { rest } from '../src/scenes/battle/basicTurns';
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
  const player = { team: 'player', ropeRebound: { hp: 100 } };
  const target = { climbing: false };
  await Reflect.apply(takeTurnWith, undefined, [bout, player, target, { id: 'snap_suplex' }]);
  expect(bout.phase).toBe('player_menu');
  expect(bout.totalOffensiveMoves).toBe(2);
  expect(player.ropeRebound).toEqual({ hp: 100 });
  expect(bout.finishTurn).not.toHaveBeenCalled();
  expect(bout.emitSnapshot).toHaveBeenCalledTimes(1);
  expect(bout.stage.focus).toHaveBeenCalledWith(null);
});

it('a rival geometry refusal ends the turn by resting, so its unused allowance expires', async () => {
  const bout = {
    phase: 'animating',
    stage: { focus: vi.fn(), refereeHome: vi.fn() },
    performMove: vi.fn(async () => 'no-room'),
    emitSnapshot: vi.fn(),
    finishTurn: vi.fn(),
  };
  const rival = { team: 'rival', ropeRebound: { hp: 100 } };
  await Reflect.apply(takeTurnWith, undefined, [bout, rival, { climbing: false }, { id: 'running_lariat' }]);
  expect(rest).toHaveBeenCalledWith(bout, rival);
  expect(rival.ropeRebound).toBeUndefined();
  expect(bout.phase).toBe('animating');
});
