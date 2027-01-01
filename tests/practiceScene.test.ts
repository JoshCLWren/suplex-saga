import { beforeEach, afterEach, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('phaser', () => ({
  default: { Math: { Clamp: (n: number, min: number, max: number) => Math.min(max, Math.max(min, n)) } },
}));
vi.mock('../src/systems/characterRenderer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/systems/characterRenderer')>()),
  ensureWrestlerTexture: vi.fn(),
}));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: vi.fn() } }));
vi.mock('../src/scenes/battle/effects', () => ({
  flashDamage: vi.fn(),
  haunt: vi.fn(),
  mouthOff: vi.fn(async () => {}),
  showFloatingText: vi.fn(),
  spawnImpactBurst: vi.fn(),
  say: vi.fn(async () => {}),
}));
import { gameState } from '../src/systems/gameState';
import { makeGymCareer } from '../src/systems/state/firstGym';
import { GYM_COACH_MODEL, gymCareerProfile } from '../src/data/gymProfiles';
import { matchFiles, matchSpec } from '../src/data/moveFile/catalogue';
import { PRACTICE_CHALLENGES } from '../src/systems/practice/catalogue';
import { buildPracticeMatch } from '../src/systems/practice/booking';
import { buildPlayerUnits, buildRivalUnits } from '../src/scenes/battle/units';
import { practiceDetails, practiceExchangeEnded, resolvePractice } from '../src/scenes/battle/practiceBout';
import { practiceMenu } from '../src/scenes/battle/practiceMenu';
import { takeCoachTurn } from '../src/scenes/battle/practiceCoach';
import { takeTurnWith } from '../src/scenes/battle/actions';
import { performMove } from '../src/scenes/battle/strikes';
import { rest } from '../src/scenes/battle/basicTurns';
import { TURN_BREATHER } from '../src/systems/moveRules';
import type { BattleScene } from '../src/scenes/BattleScene';
import type { CombatUnit } from '../src/scenes/battle/types';

for (const id of new Set(PRACTICE_CHALLENGES.flatMap((c) => [...c.allowedMoves]))) {
  const result = matchFiles.put(JSON.parse(readFileSync('moves/' + id + '.json', 'utf8')), id + '.json');
  if (!result.ok) throw Error(id + ': ' + result.problems.join('; '));
}
beforeEach(() => {
  gameState.data = makeGymCareer(gymCareerProfile('kojiro-sakamoto'), 'Coach test');
  gameState.screen = 'playing';
  gameState.activeMatchId = null;
  vi.spyOn(gameState, 'saveNow').mockResolvedValue();
});
afterEach(() => vi.restoreAllMocks());

function build(index: number) {
  gameState.data.wins = index;
  const match = buildPracticeMatch(gameState.data);
  if (!match) throw Error('practice booking unavailable');
  const players = buildPlayerUnits({} as never, match),
    rivals = buildRivalUnits({} as never, match);
  gameState.screen = 'battle';
  gameState.activeMatchId = match.id;
  const outcomes: unknown[] = [];
  const b = {
    match,
    players,
    rivals,
    matchToken: {},
    phase: 'intro',
    activeUnitUid: null,
    logText: '',
    exchange: 1,
    totalTurns: 0,
    crowdHype: 20,
    recentMoves: new Map(),
    usedMoves: new Set(),
    outside: new Set(),
    floorProps: [],
    splats: [],
    hold: null,
    hasRopes: () => true,
    emitSnapshot: (result?: unknown) => {
      if (result) outcomes.push(result);
    },
    advanceTurn: vi.fn(),
    cameras: { main: { shake: vi.fn() } },
    ringside: { shout: vi.fn() },
    time: { delayedCall: vi.fn() },
    stage: {
      ring: { interiorAt: true },
      prepare: vi.fn(async () => true),
      play: vi.fn(async (o: any) => {
        if (o.outcome === 'land') o.onImpact(o.move.group === 'grapple' ? 'slam' : 'hit', true, 0, 0);
        else o.onWhiff?.();
        return true;
      }),
      focus: vi.fn(),
      refereeHome: vi.fn(),
    },
  } as unknown as BattleScene;
  let pending: Promise<void> | undefined;
  b.performMove = (a, d, m, o) => performMove(b, a, d, m, o);
  b.takeTurnWith = (a, d, m, o) => {
    pending = takeTurnWith(b, a, d, m, o);
    return pending;
  };
  b.finishTurn = () => {
    resolvePractice(b);
  };
  return { b, a: players[0], d: rivals[0], outcomes, pending: () => pending };
}

const begin = (u: CombatUnit) => {
  u.guarding = false;
  u.sta = Math.min(u.maxSta, u.sta + TURN_BREATHER);
};
async function practice(index: number, plan: readonly string[]) {
  // Setup may use random cosmetic ids; the actual practice move/rules path must not.
  const run = build(index),
    { b, a, d } = run;
  expect(practiceDetails(b)?.phase).toBe(1);
  gameState.ensureGoalOffer(); // actual gym lobby already creates the existing career goal
  vi.spyOn(Math, 'random').mockImplementation(() => {
    throw Error('unscoped gameplay random');
  });
  const log: unknown[] = [];
  for (let exchange = 1; exchange <= PRACTICE_CHALLENGES[index].exchangeCap; exchange++) {
    b.exchange = exchange;
    begin(a);
    begin(d);
    b.phase = 'player_menu';
    b.totalTurns++;
    const id = plan[exchange - 1] ?? 'rest';
    const options = practiceMenu(b, a, d);
    const item = options.find((e) => e.key === (id === 'rest' ? 'rest' : 'move:' + id));
    if (!item || item.locked) throw Error('script illegal ' + id + ': ' + item?.locked);
    if (id === 'rest') rest(b, a);
    else {
      b.phase = 'animating';
      await b.takeTurnWith(a, d, matchSpec(matchFiles.get(id)!));
    }
    log.push({ exchange, by: 'hero', id, hp: [a.hp, d.hp], sta: [a.sta, d.sta], phase: practiceDetails(b)?.phase });
    if (resolvePractice(b)) break;
    b.phase = 'animating';
    takeCoachTurn(b, d);
    await run.pending();
    log.push({ exchange, by: 'coach', hp: [a.hp, d.hp], sta: [a.sta, d.sta], phase: practiceDetails(b)?.phase });
    if (resolvePractice(b)) break;
    practiceExchangeEnded(b, exchange);
    if (resolvePractice(b)) break;
  }
  return {
    log,
    outcome: practiceDetails(b)?.outcome,
    awards: run.outcomes,
    player: structuredClone(gameState.data.wrestlers[a.templateId]),
    matchCount: gameState.data.wins + gameState.data.losses,
  };
}

test('real booking and native unit construction use mirrored neutral stats, fixed non-bookable coach and no career effects', () => {
  const { b, a, d } = build(0);
  expect(a.appearance.model).not.toBe(d.appearance.model);
  expect(d.appearance.model).toBe(GYM_COACH_MODEL);
  expect(d.name).toBe('Esteban Cienfuegos');
  expect(d.templateId).toBe('gym_coach_esteban');
  expect(gameState.data.rosterIds).not.toContain(d.templateId);
  expect([a.hp, a.sta, a.strike, a.grapple, a.def, a.spd]).toEqual([d.hp, d.sta, d.strike, d.grapple, d.def, d.spd]);
  expect(a.injury).toBeNull();
  expect(d.injury).toBeNull();
  const first = structuredClone(b.match);
  gameState.screen = 'playing';
  const state = gameState.data.wrestlers[a.templateId];
  state.neckInjury = true;
  state.injuries = ['bruised_ribs'];
  state.maxHp += 50;
  state.maxSta += 50;
  state.strike += 20;
  gameState.data.activeManagerId = 'coach_kowal';
  gameState.data.gymConditioning = { match: 0, stamina: 6 };
  expect(buildPracticeMatch(gameState.data)).toEqual(first);
  const again = buildPlayerUnits({} as never, first)[0];
  const coach = buildRivalUnits({} as never, first)[0];
  expect([again.hp, again.sta, again.strike, again.grapple, again.def, again.spd]).toEqual([
    a.hp,
    a.sta,
    a.strike,
    a.grapple,
    a.def,
    a.spd,
  ]);
  expect(again.neckInjury).toBe(false);
  expect(again.injury).toBeNull();
  expect([coach.hp, coach.sta, coach.strike]).toEqual([d.hp, d.sta, d.strike]);
});
test.each([
  [0, ['quick_jabs', 'quick_jabs', 'knife_edge_chop', 'body_kick', 'heavy_forearm']],
  [1, ['quick_jabs', 'quick_jabs', 'body_kick', 'sidewalk_slam']],
  [2, ['knife_edge_chop', 'knife_edge_chop', 'body_kick', 'heavy_forearm']],
] as const)(
  'scripted actual legal move executor reaches challenge %i success without random or ordinary settlement',
  async (index, plan) => {
    const { outcome, awards, matchCount, log } = await practice(index, plan);
    expect(outcome, JSON.stringify(log)).toBe('success');
    expect(awards).toHaveLength(1);
    expect(awards[0]).toMatchObject({ victory: true, cashEarned: 0, practiceReward: { xp: 14, stamina: 6 } });
    expect(matchCount).toBe(index);
  }
);
test.each([0, 1, 2])('passive hero cannot collect practice reward for challenge %i', async (index) => {
  const { outcome, awards, matchCount, log } = await practice(index, []);
  expect(outcome).toBe('timeout');
  expect(awards).toHaveLength(1);
  expect(awards[0]).toMatchObject({ victory: false, xpEarned: 0, cashEarned: 0 });
  expect(
    log
      .filter((x) => (x as any).by === 'coach')
      .every((x) => (x as any).hp[0] === gymCareerProfile('kojiro-sakamoto').baseStats.maxHp)
  ).toBe(true);
  expect(matchCount).toBe(index);
  expect(gameState.data.gymDrillAtMatch ?? -1).toBeLessThan(index);
});

test('the actual coaching menu removes a completed distinct strike from suggested actions', async () => {
  const { b, a, d } = build(0);
  expect(practiceMenu(b, a, d).find((e) => e.key === 'move:quick_jabs')?.tone).toBe('hot');
  await b.takeTurnWith(a, d, matchSpec(matchFiles.get('quick_jabs')!));
  expect(practiceMenu(b, a, d).find((e) => e.key === 'move:quick_jabs')?.tone).toBe('hot');
  await b.takeTurnWith(a, d, matchSpec(matchFiles.get('quick_jabs')!));
  const options = practiceMenu(b, a, d);
  expect(options.find((e) => e.key === 'move:quick_jabs')?.tone).toBe('plain');
  expect(options.find((e) => e.key === 'move:knife_edge_chop')?.tone).toBe('hot');
  expect(options.find((e) => !e.locked)?.key).toBe('move:knife_edge_chop');
  await b.takeTurnWith(a, d, matchSpec(matchFiles.get('knife_edge_chop')!));
  expect(practiceMenu(b, a, d).find((e) => !e.locked)?.key).toBe('move:body_kick');
});

test('Haoran and Kojiro careers book the same source-quality dedicated coach without promoting him', () => {
  const first = buildPracticeMatch(gameState.data)!;
  gameState.data = makeGymCareer(gymCareerProfile('haoran-deng'), 'Second trainee');
  const second = buildPracticeMatch(gameState.data)!;
  for (const m of [first, second]) {
    expect(m.rivals[0]).toMatchObject({
      id: 'gym_coach_esteban',
      name: 'Esteban Cienfuegos',
      appearance: { model: GYM_COACH_MODEL },
    });
    expect(gameState.data.rosterIds).not.toContain(m.rivals[0].id);
  }
  expect(first.rivals[0].styles).toEqual(second.rivals[0].styles);
  expect(first.rivals[0].styles).not.toContain('Supernatural');
});

test('coach guards without attacking, and actual first blocked / retry landed move gets named feedback', async () => {
  const { b, a, d } = build(0);
  b.phase = 'animating';
  const playerHp = a.hp,
    coachSta = d.sta;
  d.guarding = true;
  takeCoachTurn(b, d);
  expect(d.guarding).toBe(true);
  expect(d.sta).toBe(coachSta);
  expect(a.hp).toBe(playerHp);
  expect(b.stage.play).not.toHaveBeenCalled();
  expect(b.time.delayedCall).toHaveBeenCalledWith(360, expect.any(Function));
  const hp = d.hp;
  await b.takeTurnWith(a, d, matchSpec(matchFiles.get('quick_jabs')!));
  expect(b.stage.play).toHaveBeenCalledWith(expect.objectContaining({ outcome: 'block' }));
  expect(d.hp).toBe(hp);
  expect(a.hp).toBe(playerHp);
  expect(practiceDetails(b)?.feedback).toContain('blocked your Quick Jab');
  expect(practiceDetails(b)?.suggestions).toContain('quick_jabs');
  await b.takeTurnWith(a, d, matchSpec(matchFiles.get('quick_jabs')!));
  expect(practiceDetails(b)?.feedback).toContain('Quick Jab landed');
  expect(practiceDetails(b)?.feedback).toContain('short');
  expect(practiceDetails(b)?.suggestions).not.toContain('quick_jabs');
});
