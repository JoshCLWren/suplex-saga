import { beforeEach, expect, test, vi } from 'vitest';
import type { CombatUnit } from '../src/scenes/battle/types';
const h = vi.hoisted(() => ({ rival: vi.fn(), gym: true }));
vi.mock('../src/systems/gameState', () => ({
  gameState: {
    get data() {
      return { gym: h.gym };
    },
  },
}));
vi.mock('../src/scenes/battle/unitRules', () => ({ knownMoves: () => [{ rules: { stamina: 34 } }] }));
vi.mock('../src/scenes/battle/rivalAI', () => ({ executeRivalTurn: h.rival }));
import { refillDequeuedStamina, resumePaidAction } from '../src/scenes/battle/turnContinuation';
import { debitStamina, finishPaidAction } from '../src/scenes/battle/turnStamina';

function fighter(uid: string, team: 'player' | 'rival') {
  return {
    uid,
    team,
    sta: 80,
    maxSta: 85,
    spd: 16,
    spatialContinuity: true,
    stance: 'up',
    ko: false,
    down: false,
  } as CombatUnit;
}
function fixture() {
  const hero = fighter('p', 'player'),
    rival = fighter('r', 'rival');
  const turn = {
    match: { format: '1v1', practice: undefined as unknown },
    matchToken: {},
    phase: 'animating',
    activeUnitUid: hero.uid,
    players: [hero],
    rivals: [rival],
    outside: new Set(),
    hasRopes: () => true,
    hold: null as unknown,
    stage: { focus: vi.fn(), refereeHome: vi.fn() },
    checkBattleEnd: vi.fn(() => false),
    finishTurn: vi.fn(),
    emitSnapshot: vi.fn(),
    time: { delayedCall: vi.fn() },
    logText: 'Move landed',
    totalTurns: 1,
    turnsThisExchange: 1,
    exchange: 1,
    turnQueue: ['r'],
  };
  return { hero, rival, turn };
}
beforeEach(() => {
  h.gym = true;
  vi.clearAllMocks();
});
test('a dequeued turn refills once, later actions never add the existing breather or advance counters', () => {
  const { hero, rival, turn } = fixture();
  rival.turnStamina = { initial: 38, remaining: 12 };
  refillDequeuedStamina(turn as never, hero);
  expect(rival.turnStamina).toBeUndefined();
  expect(hero.turnStamina).toEqual({ initial: 38, remaining: 38 });
  expect(hero.sta).toBe(80);
  debitStamina(hero, 4);
  resumePaidAction(turn as never, hero);
  expect(hero.sta).toBe(76);
  expect(hero.turnStamina?.remaining).toBe(34);
  expect(turn.phase).toBe('player_menu');
  expect(turn.turnQueue).toEqual(['r']);
  expect(turn.totalTurns).toBe(1);
  expect(turn.turnsThisExchange).toBe(1);
  expect(turn.exchange).toBe(1);
  expect(turn.finishTurn).not.toHaveBeenCalled();
  resumePaidAction(turn as never, hero); // duplicate callback after the menu reopened
  expect(turn.emitSnapshot).toHaveBeenCalledTimes(1);
  expect(turn.finishTurn).not.toHaveBeenCalled();
  turn.phase = 'animating';
  debitStamina(hero, 6);
  resumePaidAction(turn as never, hero);
  expect(hero.sta).toBe(70);
  expect(hero.turnStamina?.remaining).toBe(28);
  expect(turn.totalTurns).toBe(1);
});
test('rival continuation uses the identical allowance; stale delayed callback cannot act', () => {
  const { rival, turn } = fixture();
  turn.activeUnitUid = rival.uid;
  refillDequeuedStamina(turn as never, rival);
  debitStamina(rival, 12);
  resumePaidAction(turn as never, rival);
  expect(rival.sta).toBe(68);
  expect(rival.turnStamina?.remaining).toBe(26);
  expect(turn.time.delayedCall).toHaveBeenCalledTimes(1);
  const callback = turn.time.delayedCall.mock.calls[0][1] as () => void;
  callback();
  expect(h.rival).toHaveBeenCalledWith(turn, rival);
  turn.matchToken = {};
  callback();
  expect(h.rival).toHaveBeenCalledTimes(1);
});
test('downed actor, locked hold or exhausted allowance ends rather than making another attack', () => {
  for (const reason of ['down', 'hold', 'empty']) {
    const { hero, turn } = fixture();
    refillDequeuedStamina(turn as never, hero);
    if (reason === 'down') hero.stance = 'down';
    if (reason === 'hold') turn.hold = {};
    if (reason === 'empty') debitStamina(hero, hero.turnStamina!.remaining);
    resumePaidAction(turn as never, hero);
    expect(turn.finishTurn).toHaveBeenCalledWith(hero);
  }
});
test('practice and non-gym fights have no allowance; existing single-action finish is retained', () => {
  const { hero, turn } = fixture();
  turn.match.practice = { challengeId: 'jab' };
  refillDequeuedStamina(turn as never, hero);
  expect(hero.turnStamina).toBeUndefined();
  const more = vi.fn();
  finishPaidAction({ finishTurn: turn.finishTurn, resumePaidAction: more }, hero);
  expect(turn.finishTurn).toHaveBeenCalledWith(hero);
  expect(more).not.toHaveBeenCalled();
  turn.match.practice = undefined;
  h.gym = false;
  refillDequeuedStamina(turn as never, hero);
  expect(hero.turnStamina).toBeUndefined();
});
