import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { MoveCatalogue, matchSpec } from '../src/data/moveFile/catalogue';
import { PRACTICE_CHALLENGES, practiceChallengeAt } from '../src/systems/practice/catalogue';
import { practiceProblems } from '../src/systems/practice/feasibility';
import { startProgress, advance } from '../src/systems/practice/progress';
import { coachAction } from '../src/systems/practice/coachPolicy';
import { gameplayChance } from '../src/systems/practice/chance';
import { PRACTICE_REWARD, practiceTicket, awardPractice } from '../src/systems/practice/reward';
import { gameState } from '../src/systems/gameState';
import { FIRST_GYM_ACTIVE } from '../src/data/firstGym';
import { rawDamage } from '../src/systems/damage';
import { softenHit, hitCap } from '../src/systems/matchRules';
import { gymCareerProfile } from '../src/data/gymProfiles';
import { makeGymCareer, restoreGymCareer } from '../src/systems/state/firstGym';
import { canRunGymDrill, conditioningStamina, drillReward, DRILL_REBOUNDS } from '../src/systems/gymDrills';
import { whyNot, landChance, START_MOMENTUM } from '../src/systems/moveRules';
import type { PracticeEvent, PracticeChallenge } from '../src/systems/practice/challenge';

const [jab, thrower, survivor] = PRACTICE_CHALLENGES;
const catalogue = new MoveCatalogue();
for (const id of new Set(PRACTICE_CHALLENGES.flatMap((c) => [...c.allowedMoves]))) {
  const r = catalogue.put(JSON.parse(readFileSync('moves/' + id + '.json', 'utf8')), id + '.json');
  if (!r.ok) throw Error(id + ': ' + r.problems.join('; '));
}
const played = (move: string, coachHpRatio = 0.85, coachDown = false, heroHpRatio = 1): PracticeEvent => ({
  type: 'landed',
  move,
  coachHpRatio,
  coachDown,
  heroHpRatio,
});
const exchange = (n: number, heroHpRatio = 1): PracticeEvent => ({
  type: 'exchangeEnded',
  exchange: n,
  heroHpRatio,
  coachHpRatio: 1,
});
const scripted = (c: PracticeChallenge, events: PracticeEvent[]) =>
  events.reduce((p, e) => advance(c, p, e), startProgress(c));
const winJab = () =>
  scripted(jab, [
    played('quick_jabs'),
    played('knife_edge_chop', 0.75),
    played('body_kick', 0.65),
    played('heavy_forearm', 0.55),
  ]);
beforeEach(() => {
  gameState.data = makeGymCareer(gymCareerProfile('kojiro-sakamoto'), 'Practice test');
  gameState.screen = 'playing';
  vi.spyOn(gameState, 'saveNow').mockResolvedValue();
});
afterEach(() => vi.restoreAllMocks());

test('all catalogue references resolve real Ready files and actual endpoint constraints', () => {
  for (const challenge of PRACTICE_CHALLENGES) expect(practiceProblems(challenge, catalogue)).toEqual([]);
  expect(practiceChallengeAt(0, (c) => !practiceProblems(c, catalogue).length)).toBe(jab);
  expect(practiceChallengeAt(1, () => true)).toBe(thrower);
  expect(practiceChallengeAt(3, () => true)).toBe(jab);
  expect(practiceChallengeAt(0, (c) => c === survivor)).toBe(survivor);
  expect(practiceChallengeAt(0, () => false)).toBeUndefined();
  const broken: PracticeChallenge = {
    ...thrower,
    allowedMoves: [...thrower.allowedMoves, 'does_not_exist'],
    phases: [{ ...thrower.phases[1], objective: { kind: 'knockDown', by: ['quick_jabs'], count: 1 } }],
  };
  expect(practiceProblems(broken, catalogue)).toEqual(
    expect.arrayContaining([
      'does_not_exist: not a completed Ready move',
      'throw: quick_jabs does not end with the receiver down',
    ])
  );
});
test('ordinary rules enforce actual price, HP, stance and momentum, without deterministic override', () => {
  const mover = { sta: 85, maxSta: 85, momentum: START_MOMENTUM, injury: null, onTop: false };
  const target = { stance: 'up' as const, hpRatio: 1, staRatio: 1 };
  for (const id of jab.allowedMoves) {
    const m = matchSpec(catalogue.get(id)!);
    expect(whyNot(m, mover, target)).toBeNull();
    expect(landChance(m, mover, target)).toBeGreaterThan(0.5);
    expect(whyNot(m, { ...mover, sta: 0 }, target)).toContain('stamina');
  }
  for (const id of thrower.allowedMoves.filter((i) => !jab.allowedMoves.includes(i))) {
    const m = matchSpec(catalogue.get(id)!);
    expect(whyNot(m, mover, target)).toContain('health');
    const softened = { ...target, hpRatio: m.rules.foeHealthMax / 100 };
    expect(whyNot(m, mover, softened)).toBeNull();
    expect(landChance(m, mover, softened)).toBeGreaterThan(0.5);
    expect(whyNot(m, { ...mover, momentum: 0 }, softened)).toContain('momentum');
    expect(whyNot(m, mover, { ...softened, stance: 'down' })).not.toBeNull();
  }
});
test('distinct strikes, miss and invalid move never falsely advance; one event cannot satisfy two phases', () => {
  const p = startProgress(jab);
  const a = advance(jab, p, played('quick_jabs'));
  const missed = advance(jab, a, { type: 'missed', move: 'knife_edge_chop', heroHpRatio: 1, coachHpRatio: 0.8 });
  expect(missed.count).toBe(1);
  expect(advance(jab, missed, played('quick_jabs')).count).toBe(1);
  expect(advance(jab, a, played('retired_move'))).toBe(a);
  const b = scripted(jab, [played('quick_jabs'), played('knife_edge_chop'), played('body_kick', 0.5)]);
  expect(b).toMatchObject({ phaseIndex: 1, outcome: 'active', count: 0, distinct: [] });
  expect(advance(jab, b, played('body_kick', 0.5)).outcome).toBe('success');
  expect(winJab()).toEqual(winJab());
  expect(p).toEqual(startProgress(jab));
});
test('throw must actually land with defender down and follow previous objective', () => {
  const b = scripted(thrower, [played('quick_jabs'), played('body_kick', 0.75)]);
  expect(b.phaseIndex).toBe(1);
  expect(advance(thrower, b, played('body_kick', 0.5, true)).outcome).toBe('active');
  expect(advance(thrower, b, played('sidewalk_slam', 0.5, false)).outcome).toBe('active');
  expect(advance(thrower, b, played('sidewalk_slam', 0.5, true)).outcome).toBe('success');
});
test('survival counts exchanges only once and terminal outcome is stable', () => {
  const p = startProgress(survivor);
  const a = advance(survivor, p, exchange(1));
  expect(advance(survivor, a, exchange(1))).toBe(a);
  expect(advance(survivor, a, exchange(3))).toBe(a);
  const b = scripted(survivor, [exchange(1), exchange(2), exchange(3, 0.45)]);
  expect(b.phaseIndex).toBe(1);
  const won = advance(survivor, b, played('heavy_forearm', 0.8, false, 0.45));
  expect(won.outcome).toBe('success');
  expect(advance(survivor, won, exchange(4, 0))).toBe(won);
  const low = scripted(survivor, [exchange(1), exchange(2), exchange(3, 0.3)]);
  expect(low.phaseIndex).toBe(0);
  expect(advance(survivor, low, exchange(4, 0)).outcome).toBe('defeat');
  expect(
    scripted(
      jab,
      Array.from({ length: jab.exchangeCap }, (_, i) => exchange(i + 1))
    ).outcome
  ).toBe('timeout');
});
test('coach picks deterministic least-repeated legal move and real recovery/rest fallback; cosmetic RNG not consumed', () => {
  const context = { down: false, legal: (id: string) => id !== 'knife_edge_chop', recent: ['quick_jabs'] };
  expect(coachAction(jab.coach, context)).toBe('body_kick');
  expect(coachAction(jab.coach, { ...context, recent: [] })).toBe('quick_jabs');
  expect(coachAction(jab.coach, { ...context, down: true })).toBe('getUp');
  expect(coachAction(jab.coach, { ...context, legal: () => false })).toBe('rest');
  const random = vi.fn(() => {
    throw Error('consumed randomness');
  });
  expect(gameplayChance(true, 0.5, random)).toBe(true);
  expect(gameplayChance(true, 0.49, random)).toBe(false);
  expect(random).not.toHaveBeenCalled();
  expect(gameplayChance(false, 0.8, () => 0.7)).toBe(true);
});
test('success grants existing maximum conditioning result once, no cash or career settlement', () => {
  const id = gameState.data.rosterIds[0],
    w = gameState.data.wrestlers[id],
    cash = gameState.data.cash,
    xp = w.xp;
  const before = {
    wins: gameState.data.wins,
    losses: gameState.data.losses,
    rivals: structuredClone(gameState.data.rivalStables),
    injuries: [...w.injuries],
    training: gameState.data.trainingCount,
  };
  const old = drillReward(Array.from({ length: DRILL_REBOUNDS }, () => 'perfect' as const))!;
  expect(PRACTICE_REWARD).toEqual({ xp: old.xp, stamina: old.stamina });
  const ticket = practiceTicket(gameState, id, jab)!;
  const other = practiceTicket(gameState, id, jab)!;
  expect(ticket).toBeDefined();
  expect(canRunGymDrill(gameState.data, id)).toBe(true);
  expect(awardPractice(gameState, ticket, winJab())).toMatchObject({ xp: 14, stamina: 6, cashEarned: 0 });
  expect(awardPractice(gameState, other, winJab())).toBeUndefined();
  expect(w.xp).toBe(xp + 14);
  expect(conditioningStamina(gameState.data, id)).toBe(6);
  expect(gameState.data).toMatchObject({
    cash,
    wins: before.wins,
    losses: before.losses,
    rivalStables: before.rivals,
    trainingCount: before.training + 1,
  });
  expect(w.injuries).toEqual(before.injuries);
  const reloaded = structuredClone(gameState.data);
  expect(restoreGymCareer(reloaded)).toBe(true);
  gameState.data = reloaded;
  expect(practiceTicket(gameState, id, jab)).toBeUndefined();
  expect(awardPractice(gameState, ticket, winJab())).toBeUndefined();
  gameState.data.wins += 1;
  expect(practiceTicket(gameState, id, jab)).toBeDefined();
});
test('failure, timeout, abandon, wrong actor or stale interval grants nothing and retry remains available', () => {
  const id = gameState.data.rosterIds[0],
    ticket = practiceTicket(gameState, id, jab)!;
  const initial = structuredClone(gameState.data);
  expect(awardPractice(gameState, ticket, advance(jab, startProgress(jab), exchange(1, 0)))).toBeUndefined();
  expect(
    awardPractice(
      gameState,
      ticket,
      scripted(
        jab,
        Array.from({ length: jab.exchangeCap }, (_, i) => exchange(i + 1))
      )
    )
  ).toBeUndefined();
  expect(awardPractice(gameState, ticket, startProgress(jab))).toBeUndefined();
  expect(awardPractice(gameState, ticket, { ...winJab(), challengeId: thrower.id })).toBeUndefined();
  expect(practiceTicket(gameState, 'not-the-player', jab)).toBeUndefined();
  expect(gameState.data).toEqual(initial);
  expect(gameState.saveNow).not.toHaveBeenCalled();
  expect(practiceTicket(gameState, id, jab)).toBeDefined();
  gameState.data.losses += 1;
  expect(awardPractice(gameState, ticket, winJab())).toBeUndefined();
});

// This uses the actual fight damage floor/cap at midpoint variance for mirrored neutral stats.
// It checks initial feasibility, not a substitute for the live scene's complete playthrough.
test('base stats and actual damage function permit the initial throw threshold for every playable hero', () => {
  const rows = FIRST_GYM_ACTIVE.map(([model]) => {
    const base = gymCareerProfile(model).baseStats;
    const strikeDamage = (id: string) => {
      const power = matchSpec(catalogue.get(id)!).rules.power;
      return softenHit(Math.round(rawDamage(base.strike, power, base.def)), base.maxHp, hitCap(power));
    };
    const soften = (strikeDamage('quick_jabs') + strikeDamage('body_kick')) / base.maxHp;
    const survive = 1 - jab.coach.moves.reduce((n, id) => n + strikeDamage(id), 0) / base.maxHp;
    return { model, soften, survive };
  });
  for (const row of rows) expect(row.soften, row.model).toBeGreaterThanOrEqual(0.1);
  for (const row of rows) expect(row.survive, row.model).toBeGreaterThanOrEqual(0.4);
});
