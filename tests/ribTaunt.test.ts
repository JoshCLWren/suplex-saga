import { gymLadder } from '../src/systems/gymLadder';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('phaser', () => ({
  default: { Math: { Clamp: (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n)) } },
}));
vi.mock('../src/scenes/battle/effects', () => ({ showFloatingText: vi.fn(), say: vi.fn(), mouthOff: vi.fn() }));
vi.mock('../src/scenes/battle/pins', () => ({ executePin: vi.fn(async () => {}) }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: vi.fn() } }));
import { gameState } from '../src/systems/gameState';
import { makeGymCareer } from '../src/systems/state/firstGym';
import { FIRST_GYM_STARTERS } from '../src/data/firstGym';
import { WRESTLER_TEMPLATES } from '../src/data/roster';
import { rollInjury } from '../src/scenes/battle/falls';
import { executePin } from '../src/scenes/battle/pins';
import { executeRivalTurn } from '../src/scenes/battle/rivalAI';
import { whyNotMove, whyNotTaunt, restIsPointless } from '../src/scenes/battle/boutRules';
import { taunt, rest } from '../src/scenes/battle/basicTurns';
import { getMenu } from '../src/scenes/battle/menu';
import { matchFiles, matchStance, resultOf } from '../src/data/moveFile/catalogue';
import type { CombatUnit, MenuEntry } from '../src/scenes/battle/types';
import type { MoveSpec } from '../src/data/moves';

beforeEach(() => {
  const chosen = structuredClone(WRESTLER_TEMPLATES.rocco);
  [chosen.appearance.model, chosen.name] = FIRST_GYM_STARTERS[0];
  gameState.data = makeGymCareer(chosen, 'Rib taunt parity');
  for (const name of ['body_kick', 'german_suplex']) {
    const parsed = matchFiles.put(JSON.parse(readFileSync('moves/' + name + '.json', 'utf8')), name + '.json');
    if (!parsed.ok || parsed.move.status !== 'ready') throw Error('missing actual Ready move: ' + name);
  }
});
afterEach(() => {
  vi.restoreAllMocks();
  for (const name of ['body_kick', 'german_suplex']) matchFiles.remove(name);
});

type ProbeUnit = Pick<
  CombatUnit,
  | 'ko'
  | 'down'
  | 'stance'
  | 'sta'
  | 'maxSta'
  | 'hp'
  | 'maxHp'
  | 'momentum'
  | 'injury'
  | 'climbing'
  | 'activeSlot'
  | 'onApron'
  | 'moves'
  | 'styles'
  | 'homeX'
  | 'homeY'
  | 'visibleHeight'
  | 'tauntBuff'
  | 'guarding'
  | 'ropeRebound'
  | 'rivalRopeFollowUp'
  | 'uid'
  | 'team'
  | 'templateId'
  | 'name'
>;

function ordinaryBout() {
  const s = gameState.data.rivalStables.find((r) => r.id === gymLadder(gameState.data).next?.stable)!;
  const match = gameState.createMatchAgainstWrestler(s.memberIds[0], s.id, { forcedFormat: '1v1' });
  if (!match) throw Error('ordinary booking failed');
  const bodyKick = matchFiles.get('body_kick');
  const miss = bodyKick && resultOf(bodyKick, 'dodge');
  if (!miss) throw Error('actual Ready Body Kick must have a miss');
  const back = matchStance(miss.attackerEnds);
  expect(back).toBe('back');
  const common: Omit<ProbeUnit, 'uid' | 'team' | 'templateId' | 'name'> = {
    ko: false,
    down: false,
    stance: 'up',
    sta: 90,
    maxSta: 100,
    hp: 70,
    maxHp: 100,
    momentum: 10,
    injury: null,
    climbing: false,
    activeSlot: 0,
    onApron: false,
    moves: [],
    styles: ['Powerhouse'],
    homeX: 100,
    homeY: 100,
    visibleHeight: 100,
    tauntBuff: false,
    guarding: false,
  };
  const rival: ProbeUnit = { ...common, uid: 'rival', team: 'rival', templateId: s.memberIds[0], name: 'Tane' };
  const player: ProbeUnit = {
    ...common,
    uid: 'player',
    team: 'player',
    templateId: gameState.data.rosterIds[0],
    name: 'Kojiro',
    stance: back,
    hp: 80,
  };
  const bout = {
    match,
    players: [player],
    rivals: [rival],
    outside: new Set(),
    hold: null,
    knuckles: new Set(),
    blind: null,
    turnQueue: [],
    floorProps: [],
    splats: [],
    totalTurns: 2,
    hasRopes: () => true,
    recentMoves: new Map(),
    takeTurnWith: vi.fn(),
    checkBattleEnd: vi.fn(),
    emitSnapshot: vi.fn(),
    logText: '',
    time: { delayedCall: vi.fn() },
    phase: 'player_menu',
    activeUnitUid: player.uid,
    isWeaponLegalInMatch: () => false,
    canFleeMatch: () => false,
    getUnit: (id: string) => (id === player.uid ? player : rival),
  };
  return { bout, player, rival };
}

test('real injury roll followed by ordinary AI bypass chance cannot taunt with bruised ribs; chooses a legal alternative', () => {
  const { bout, player, rival } = ordinaryBout();
  const rng = vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.99).mockReturnValue(0);
  // A 30 HP hit to this 100HP rival qualifies under the actual injury rules.
  Reflect.apply(rollInjury, undefined, [bout, rival, 30]);
  expect(rival.injury).toBe('bruised_ribs');
  expect(whyNotTaunt(rival)).toBe('You are hurt');
  Reflect.apply(executeRivalTurn, undefined, [bout, rival]);
  expect(rival.tauntBuff).toBe(false);
  expect(rival.momentum).toBe(10);
  expect(bout.takeTurnWith).toHaveBeenCalledOnce();
  const choice: MoveSpec | undefined = bout.takeTurnWith.mock.calls[0]?.[2];
  if (!choice) throw Error('injured rival did not choose legal move');
  expect(Reflect.apply(whyNotMove, undefined, [bout, rival, player, choice])).toBeNull();
  rng.mockRestore();
});

const allowedInjuries: ProbeUnit['injury'][] = [null, 'sprained_wrist', 'tweaked_back', 'sore_shoulder'];
test.each(allowedInjuries)('same ordinary AI taunt chance preserves existing +25 and buff with injury %s', (injury) => {
  const { bout, rival } = ordinaryBout();
  rival.injury = injury;
  expect(whyNotTaunt(rival)).toBeNull();
  vi.spyOn(Math, 'random').mockReturnValue(0);
  Reflect.apply(executeRivalTurn, undefined, [bout, rival]);
  expect(rival.tauntBuff).toBe(true);
  expect(rival.momentum).toBe(35);
  expect(bout.takeTurnWith).not.toHaveBeenCalled();
});

test('actual player menu and direct taunt share same injury restriction, healthy taunt remains available', () => {
  const { bout, player, rival } = ordinaryBout();
  player.stance = 'up';
  const menu = (): MenuEntry[] => Reflect.apply(getMenu, undefined, [bout, rival.uid]);
  expect(menu().some((e) => e.key === 'taunt' && !e.locked)).toBe(true);
  player.injury = 'bruised_ribs';
  expect(menu().some((e) => e.key === 'taunt' && !e.locked)).toBe(false);
  Reflect.apply(taunt, undefined, [bout, player]);
  expect(player.momentum).toBe(10);
  expect(player.tauntBuff).toBe(false);
  expect(bout.emitSnapshot).not.toHaveBeenCalled();
  expect(bout.time.delayedCall).not.toHaveBeenCalled();
});

test('a rival chooses the actual early pin without carrying an unused rebound forward', () => {
  const { bout, player, rival } = ordinaryBout();
  player.stance = 'down';
  player.down = true;
  rival.rivalRopeFollowUp = 'running_lariat';
  rival.ropeRebound = { hp: rival.hp };
  vi.spyOn(Math, 'random').mockReturnValue(0);
  Reflect.apply(executeRivalTurn, undefined, [bout, rival]);
  expect(executePin).toHaveBeenCalledWith(bout, rival, player);
  expect(rival.ropeRebound).toBeUndefined();
  expect(rival.rivalRopeFollowUp).toBeUndefined();
});

test('a rival resting instead of attacking loses the previous rebound allowance', () => {
  const { bout, player, rival } = ordinaryBout();
  player.stance = 'up';
  rival.sta = 10;
  rival.rivalRopeFollowUp = 'running_lariat';
  rival.ropeRebound = { hp: rival.hp };
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
  Reflect.apply(executeRivalTurn, undefined, [bout, rival]);
  expect(rival.guarding).toBe(true);
  expect(rival.sta).toBe(42);
  expect(rival.ropeRebound).toBeUndefined();
});

test('a rival planned legal attack alone receives the temporary discount', () => {
  const { bout, player, rival } = ordinaryBout();
  const name = 'running_lariat';
  const parsed = matchFiles.put(JSON.parse(readFileSync('moves/' + name + '.json', 'utf8')), name + '.json');
  if (!parsed.ok) throw Error('actual running lariat unavailable');
  try {
    player.stance = 'up';
    rival.momentum = 0;
    rival.rivalRopeFollowUp = name;
    rival.ropeRebound = { hp: rival.hp };
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    Reflect.apply(executeRivalTurn, undefined, [bout, rival]);
    expect(bout.takeTurnWith).toHaveBeenCalledOnce();
    expect(bout.takeTurnWith.mock.calls[0][2].id).toBe(name);
    expect(rival.ropeRebound).toEqual({ hp: rival.hp });
    expect(rival.rivalRopeFollowUp).toBeUndefined();
  } finally {
    matchFiles.remove(name);
  }
});

test('paid action allowance is checked in menu and AI; zero-cost rest/taunt cannot recycle a spent turn', () => {
  const { bout, player, rival } = ordinaryBout();
  const actor = Object.assign(player, { turnStamina: { initial: 38, remaining: 3 }, sta: 60 });
  const bodyKick = matchFiles.get('body_kick')!;
  const move = {
    id: bodyKick.id,
    group: bodyKick.category,
    rules: { ...bodyKick.rules, foe: bodyKick.rules.foe.map(matchStance), leaves: 'up' },
    name: bodyKick.name,
    keys: [],
  } as MoveSpec;
  rival.stance = 'up';
  expect(Reflect.apply(whyNotMove, undefined, [bout, actor, rival, move])).toContain('remaining this turn');
  const menu = Reflect.apply(getMenu, undefined, [bout, rival.uid]) as MenuEntry[];
  expect(menu.find((e) => e.key === 'end_turn' && !e.locked)).toBeDefined();
  expect(menu.find((e) => e.key === 'rest' && !e.locked)).toBeUndefined();
  expect(menu.find((e) => e.key === 'taunt' && !e.locked)).toBeUndefined();
  expect(restIsPointless(actor as CombatUnit)).toBe('Choose at the start of a turn');
  expect(whyNotTaunt(actor)).toBe('Choose at the start of a turn');
  const before = actor.sta,
    momentum = actor.momentum;
  Reflect.apply(rest, undefined, [bout, actor]);
  Reflect.apply(taunt, undefined, [bout, actor]);
  expect(actor.sta).toBe(before);
  expect(actor.momentum).toBe(momentum);
  expect(actor.turnStamina.remaining).toBe(3);
});
