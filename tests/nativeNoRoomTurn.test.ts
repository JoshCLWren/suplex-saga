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
