import { gymLadder } from '../src/systems/gymLadder';
import { PRACTICE_CHALLENGES } from '../src/systems/practice/catalogue';
import { startProgress } from '../src/systems/practice/progress';
import { practiceTicket, awardPractice } from '../src/systems/practice/reward';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { gameState } from '../src/systems/gameState';
import { makeGymCareer, restoreGymCareer } from '../src/systems/state/firstGym';
import { FIRST_GYM_STARTERS } from '../src/data/firstGym';
import { WRESTLER_TEMPLATES } from '../src/data/roster';
import type { DualGoalOffer, SaveData } from '../src/types';
import { renderGymGoal } from '../src/ui/screens/gymGoal';

const cleanMetrics = { totalTurns: 3, totalMoves: 2, crowdHype: 12, remainingHpRatio: 0.8 };
function captain() {
  return gameState.data.wrestlers[gameState.data.rosterIds[0]];
}
function book() {
  const rival = gameState.data.rivalStables.find((r) => r.id === gymLadder(gameState.data).next?.stable)!;
  const match = gameState.createMatchAgainstWrestler(rival.memberIds[0], rival.id, { forcedFormat: '1v1' });
  if (!match) throw Error('ordinary gym booking refused');
  return match;
}
function reload() {
  const saved: SaveData = JSON.parse(JSON.stringify(gameState.data));
  expect(restoreGymCareer(saved)).toBe(true);
  gameState.data = saved;
}
function legacyOffer(random: number): DualGoalOffer {
  gameState.data.gym = false;
  vi.spyOn(Math, 'random').mockReturnValue(random);
  const offer = gameState.ensureGoalOffer(true);
  gameState.data.gym = true;
  return offer;
}

beforeEach(() => {
  const chosen = structuredClone(WRESTLER_TEMPLATES.rocco);
  [chosen.appearance.model, chosen.name] = FIRST_GYM_STARTERS[0];
  gameState.data = makeGymCareer(chosen, 'Gym goal tests');
  gameState.screen = 'playing';
  vi.spyOn(gameState, 'saveNow').mockResolvedValue();
  vi.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test.each([0, 0.99])('a new gym has only an attainable goal and usable existing reward at RNG %s', (rng) => {
  vi.spyOn(Math, 'random').mockReturnValue(rng);
  const offer = gameState.ensureGoalOffer();
  expect(offer.bad).toBeNull();
  expect(offer.chosenAlignment).toBe('good');
  expect(offer.good.kind).toBe(rng === 0 ? 'win_clean' : 'train_sets');
  expect(offer.good.target).toBe(rng === 0 ? 1 : 2);
  expect(offer.good.rewardKind).toBe(rng === 0 ? 'salary_mult' : 'stat_boost');
  expect(offer.good.faceDelta).toBe(rng === 0 ? 14 : 12);
  expect(gameState.saveNow).toHaveBeenCalledOnce();
  expect(gameState.ensureGoalOffer(true)).toBe(offer);
  gameState.chooseGoal('bad');
  gameState.recordGoalProgress('use_weapon', 2);
  gameState.recordGoalProgress('win_hardcore');
  gameState.recordGoalProgress('break_up_fight');
  expect(gameState.ensureGoalOffer()).toBe(offer);
  expect(offer.good.progress).toBe(0);
  expect(gameState.data.goalsCompleted).toBe(0);
  expect(gameState.saveNow).toHaveBeenCalledOnce();
});

test('old reachable partial offer keeps its exact progress and reward; normalization writes once then reload never rerolls', () => {
  const old = legacyOffer(0.6); // Iron Discipline; ordinary old salary reward.
  expect(old.good.kind).toBe('train_sets');
  expect(old.good.rewardKind).toBe('salary_mult');
  old.good.progress = 1;
  old.chosenAlignment = 'good';
  const previousId = old.good.id;
  vi.mocked(gameState.saveNow).mockClear();
  const goal = gameState.ensureGoalOffer();
  expect(goal.good).toMatchObject({ id: previousId, progress: 1, rewardKind: 'salary_mult' });
  expect(goal.good.description).toBe('Complete 2 coach practices (one between matches).');
  expect(goal.bad).toBeNull();
  expect(gameState.saveNow).toHaveBeenCalledOnce();
  reload();
  expect(gameState.ensureGoalOffer(true)).toEqual(goal);
  expect(gameState.saveNow).toHaveBeenCalledOnce();
});

test('unreachable old goal and reward are replaced, without undoing paid rewards or existing stats', () => {
  const old = legacyOffer(0.99);
  expect(old.good.kind).toBe('break_up_fight');
  old.good.rewardKind = 'stable_size';
  old.good.rewardLabel = '+1 MAX STABLE SIZE';
  old.chosenAlignment = 'bad';
  gameState.data.goalsCompleted = 4;
  gameState.data.salaryMultiplier = 1.3;
  gameState.data.maxRosterSize = 2;
  captain().strike += 6;
  captain().bonusStrike += 6;
  const earned = {
    cash: gameState.data.cash,
    strike: captain().strike,
    bonus: captain().bonusStrike,
    goals: gameState.data.goalsCompleted,
    size: gameState.data.maxRosterSize,
    salary: gameState.data.salaryMultiplier,
  };
  const a = gameState.ensureGoalOffer();
  expect(a.good.kind).toBe('train_sets');
  expect(a.good.progress).toBe(0);
  expect(a.good.rewardKind).toBe('stat_boost');
  expect(a.bad).toBeNull();
  expect(gameState.data.recentNews[0]).toContain('Earned rewards are unchanged');
  expect({
    cash: gameState.data.cash,
    strike: captain().strike,
    bonus: captain().bonusStrike,
    goals: gameState.data.goalsCompleted,
    size: gameState.data.maxRosterSize,
    salary: gameState.data.salaryMultiplier,
  }).toEqual(earned);
});

test('reachable partial goal with obsolete stable-size reward keeps earned progress but never offers expansion', () => {
  const old = legacyOffer(0.5);
  expect(old.good.kind).toBe('train_sets');
  old.good.progress = 1;
  old.good.rewardKind = 'stable_size';
  old.good.rewardLabel = '+1 MAX STABLE SIZE';
  const next = gameState.ensureGoalOffer();
  expect(next.good.id).toBe(old.good.id);
  expect(next.good.progress).toBe(1);
  expect(next.good.rewardKind).not.toBe('stable_size');
  expect(gameState.data.maxRosterSize).toBe(1);
  expect(gameState.data.goalsCompleted).toBe(0);
});

test('two actual Ring Drills separated by settled match complete the goal once; old stations and stale clicks cannot farm progress', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
  const offer = gameState.ensureGoalOffer();
  expect(offer.good.kind).toBe('train_sets');
  const id = captain().id;
  const before = {
    strike: captain().strike,
    grapple: captain().grapple,
    bonusStrike: captain().bonusStrike,
    bonusGrapple: captain().bonusGrapple,
  };
  expect(gameState.applyHeavyBagResult(id, 100, 1, false).cashEarned).toBe(0);
  expect(gameState.applySquatRackResult(id, 10, 10, 10, false).cashEarned).toBe(0);
  expect(offer.good.progress).toBe(0);
  expect(completePractice(id)?.xp).toBe(14);
  expect(offer.good.progress).toBe(1);
  expect(gameState.applyRingDrillsResult(id).cashEarned).toBe(0);
  reload();
  const match = book();
  expect(gameState.applyRingDrillsResult(id).cashEarned).toBe(0); // mere booking isn't a settlement
  expect(gameState.ensureGoalOffer().good.progress).toBe(1);
  gameState.applyMatchDefeat(match);
  expect(completePractice(id)?.xp).toBe(14);
  expect(gameState.data.goalsCompleted).toBe(1);
  expect(gameState.getMoralityInfo().face).toBe(12);
  for (const [key, value] of Object.entries(before)) expect(Reflect.get(captain(), key)).toBe(value + 3);
  expect(gameState.ensureGoalOffer().good.progress).toBe(0);
  reload();
  expect(gameState.applyRingDrillsResult(id).cashEarned).toBe(0);
  expect(gameState.data.goalsCompleted).toBe(1);
});

test('actual clean wins use unchanged salary and reputation values; dirty wins do not advance and completed save cannot repay', () => {
  const offer = gameState.ensureGoalOffer();
  expect(offer.good.kind).toBe('win_clean');
  gameState.applyMatchVictory(book(), { ...cleanMetrics, cheatedInMatch: true });
  expect(offer.good.progress).toBe(0);
  expect(gameState.data.goalsCompleted).toBe(0);
  const snapshots: SaveData[] = [];
  vi.mocked(gameState.saveNow).mockImplementation(async () => {
    snapshots.push(structuredClone(gameState.data));
  });
  const m = book();
  const paid = gameState.applyMatchVictory(m, cleanMetrics);
  expect(paid.cashEarned).toBe(m.rewardCash);
  expect(gameState.data.salaryMultiplier).toBe(1.15);
  expect(gameState.data.goalsCompleted).toBe(1);
  expect(gameState.getMoralityInfo().face).toBe(18); // ordinary clean-win +4 plus existing goal +14
  const completed = snapshots.filter((s) => s.goalsCompleted === 1);
  expect(completed.length).toBeGreaterThan(0);
  expect(completed.every((s) => s.salaryMultiplier === 1.15)).toBe(true);
  const interrupted = completed.find((s) => s.activeGoalOffer?.completed);
  if (!interrupted) throw Error('no pre-reroll completion save');
  expect(restoreGymCareer(interrupted)).toBe(true);
  gameState.data = interrupted;
  gameState.ensureGoalOffer();
  expect(gameState.data.goalsCompleted).toBe(1);
  expect(gameState.data.salaryMultiplier).toBe(1.15);
  expect(gameState.ensureGoalOffer().good.progress).toBe(0);
  const next = book();
  const second = gameState.applyMatchVictory(next, cleanMetrics);
  expect(second.cashEarned).toBe(Math.round(next.rewardCash * 1.15));
  expect(gameState.data.salaryMultiplier).toBe(1.3);
  expect(gameState.data.goalsCompleted).toBe(2);
});

test('legacy non-gym dual offers preserve the two alignments and reroll/selection behavior', () => {
  gameState.data.gym = false;
  const dual = gameState.ensureGoalOffer();
  expect(dual.good.kind).toBe('win_clean');
  expect(dual.bad?.kind).toBe('use_weapon');
  expect(dual.chosenAlignment).toBeNull();
  gameState.chooseGoal('bad');
  expect(dual.chosenAlignment).toBe('bad');
  const after = gameState.ensureGoalOffer(true);
  expect(after).not.toBe(dual);
  expect(after.bad?.kind).toBe('use_weapon');
  expect(after.chosenAlignment).toBeNull();
});

test('the first-gym goal card exposes current progress and only the existing reachable reward', () => {
  class Node {
    textContent = '';
    dataset: Record<string, string> = {};
    children: Node[] = [];
    replaceChildren(...nodes: Node[]) {
      this.children = nodes;
    }
    append(...nodes: Node[]) {
      this.children.push(...nodes);
    }
    setAttribute() {}
  }
  vi.stubGlobal('document', { createElement: () => new Node() });
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
  const host = new Node();
  Reflect.apply(renderGymGoal, undefined, [host]);
  expect(host.children.map((n) => n.textContent)).toEqual([
    'CAREER GOAL',
    'IRON DISCIPLINE · 0/2',
    'Complete 2 coach practices (one between matches).',
    'Reward: +3 strike and +3 grapple permanently · +12 sportsmanship (Face)',
    'Goals completed: 0',
    'Career benefits: 100% base win pay · +0 strike · +0 grapple',
    'Face (sportsmanship) 0/100 · Heel (rule-breaking) 0/100',
    'Goals reward automatically. Conduct shapes post-match behavior; cheating costs popularity and can reduce pay.',
  ]);
  completePractice(captain().id);
  Reflect.apply(renderGymGoal, undefined, [host]);
  expect(host.children[1].textContent).toBe('IRON DISCIPLINE · 1/2');
});

test('actual completed clean goal shows earned salary and current sportsmanship after reload, not only the upcoming goal', () => {
  gameState.ensureGoalOffer();
  gameState.applyMatchVictory(book(), cleanMetrics);
  reload();
  class Node {
    textContent = '';
    dataset: Record<string, string> = {};
    children: Node[] = [];
    replaceChildren(...nodes: Node[]) {
      this.children = nodes;
    }
    append(...nodes: Node[]) {
      this.children.push(...nodes);
    }
    setAttribute() {}
  }
  vi.stubGlobal('document', { createElement: () => new Node() });
  const host = new Node();
  Reflect.apply(renderGymGoal, undefined, [host]);
  const labels = host.children.map((n) => n.textContent);
  expect(labels).toContain('Career benefits: 115% base win pay · +0 strike · +0 grapple');
  expect(labels).toContain('Face (sportsmanship) 18/100 · Heel (rule-breaking) 0/100');
  expect(labels.some((x) => x.includes('MATCH SALARY MULTIPLIER NOW 115%'))).toBe(true);
});

function completePractice(id: string) {
  const challenge = PRACTICE_CHALLENGES[0];
  const ticket = practiceTicket(gameState, id, challenge);
  return ticket && awardPractice(gameState, ticket, { ...startProgress(challenge), outcome: 'success' });
}
