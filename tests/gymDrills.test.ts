import { gymConditioningReceipt } from '../src/ui/screens/gymBenefits';
import { gymLadder } from '../src/systems/gymLadder';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { renderGym } from '../src/ui/screens/firstGym';
import { gameState } from '../src/systems/gameState';
import { makeGymCareer, restoreGymCareer } from '../src/systems/state/firstGym';
import { FIRST_GYM_STARTERS } from '../src/data/firstGym';
import { WRESTLER_TEMPLATES } from '../src/data/roster';
import { canRunGymDrill, conditioningStamina } from '../src/systems/gymDrills';
import { PRACTICE_CHALLENGES } from '../src/systems/practice/catalogue';
import { startProgress } from '../src/systems/practice/progress';
import { practiceTicket, awardPractice } from '../src/systems/practice/reward';
import { matchFiles } from '../src/data/moveFile/catalogue';
import { readFileSync } from 'node:fs';
import { recordHospitalStays } from '../src/systems/hospital';

vi.mock('../src/ui/wrestlerFaces', () => ({ paintFace: vi.fn() }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: vi.fn() } }));

class Element {
  innerHTML = '';
  hidden = false;
  disabled = false;
  type = '';
  className = '';
  textContent = '';
  dataset: Record<string, string> = {};
  children: Element[] = [];
  onclick?: () => void;
  append(...nodes: Element[]) {
    this.children.push(...nodes);
  }
  setAttribute() {}
  replaceChildren(...nodes: Element[]) {
    this.children = nodes;
  }
}
class Root extends Element {
  private readonly nodes = new Map<string, Element>();
  querySelector(selector: string) {
    let node = this.nodes.get(selector);
    if (!node) {
      node = new Element();
      this.nodes.set(selector, node);
    }
    return node;
  }
}
function buildGym() {
  const root = new Root();
  const booking = vi.fn();
  const render = () => {
    root.querySelector('.gym-rivals').replaceChildren();
    Reflect.apply(renderGym, undefined, [{ root, startCustomMatch: booking, renderOverworldHUD: render }]);
  };
  const drills = () => root.querySelector('.gym-drills');
  const action = () => drills().children.find((node) => node.type === 'button');
  render();
  expect(gameState.data.activeGoalOffer?.good.kind).toBe('win_clean');
  expect(gameState.saveNow).toHaveBeenCalledOnce();
  vi.mocked(gameState.saveNow).mockClear();
  return { root, drills, action, render, booking };
}
function hero() {
  const w = gameState.data.wrestlers[gameState.data.rosterIds[0]];
  if (!w) throw Error('missing gym captain');
  return w;
}
function book() {
  const s = gameState.data.rivalStables.find((r) => r.id === gymLadder(gameState.data).next?.stable)!;
  const match = gameState.createMatchAgainstWrestler(s.memberIds[0], s.id, { forcedFormat: '1v1' });
  if (!match) throw Error('missing ordinary gym match');
  return match;
}
function rewardSnapshot() {
  const w = hero();
  return {
    cash: gameState.data.cash,
    maxSta: w.maxSta,
    maxHp: w.maxHp,
    training: gameState.data.trainingCount,
    xp: w.xp,
  };
}
function expectOneReward(before: ReturnType<typeof rewardSnapshot>) {
  expect(conditioningStamina(gameState.data, hero().id)).toBe(6);
  expect(rewardSnapshot()).toEqual({
    cash: before.cash,
    maxSta: before.maxSta,
    maxHp: before.maxHp,
    training: before.training + 1,
    xp: before.xp + 14,
  });
}
const challenge = PRACTICE_CHALLENGES[0];
for (const id of new Set(PRACTICE_CHALLENGES.flatMap((c) => [...c.allowedMoves]))) {
  const result = matchFiles.put(JSON.parse(readFileSync('moves/' + id + '.json', 'utf8')), id + '.json');
  if (!result.ok) throw Error(result.problems.join('; '));
}
function completePractice() {
  const ticket = practiceTicket(gameState, hero().id, challenge);
  if (!ticket) throw Error('practice unavailable');
  return awardPractice(gameState, ticket, { ...startProgress(challenge), outcome: 'success' })!;
}
beforeEach(() => {
  vi.stubGlobal('document', { createElement: () => new Element() });
  vi.spyOn(gameState, 'saveNow').mockResolvedValue();
  const chosen = structuredClone(WRESTLER_TEMPLATES.rocco);
  [chosen.appearance.model, chosen.name] = FIRST_GYM_STARTERS[0];
  gameState.data = makeGymCareer(chosen, 'Gym Conditioning Test');
  gameState.screen = 'playing';
  vi.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('new lobby exposes one existing conditioning reward and protects against stale or direct repeat', () => {
  const ui = buildGym();
  expect(ui.root.innerHTML).toContain('gym-drills');
  const before = rewardSnapshot();
  expect(ui.action()?.disabled).toBe(false);
  expect(ui.drills().children[1]?.textContent).toContain('Earn 14 XP');
  ui.action()?.onclick?.();
  expect(ui.booking).toHaveBeenCalledWith(
    expect.objectContaining({ practice: expect.objectContaining({ challengeId: challenge.id }), rewardCash: 0 })
  );
  expect(gameState.data.gymDrillAtMatch).toBeUndefined();
  ui.render();
  expect(completePractice().xp).toBe(14);
  ui.render();
  expectOneReward(before);
  expect(gameState.data.gymDrillAtMatch).toBe(0);
  expect(ui.action()?.disabled).toBe(true);
  expect(gameState.saveNow).toHaveBeenCalledOnce();
  expect(practiceTicket(gameState, hero().id, challenge)).toBeUndefined();
  expect(gameState.applyRingDrillsResult(hero().id).statText).toContain('Use coach practice');
  expectOneReward(before);
  expect(gameState.saveNow).toHaveBeenCalledOnce();
});

test('persisted practice stays used across old-save restoration, reload, rest and booking', () => {
  const ui = buildGym();
  const before = rewardSnapshot();
  completePractice();
  // Simulate the save/restore boundary using the real gym restore and serialized state shape.
  const old = structuredClone(gameState.data);
  expect(restoreGymCareer(old)).toBe(true);
  gameState.data = old;
  ui.render();
  expect(ui.action()?.disabled).toBe(true);
  recordHospitalStays(gameState.data, []);
  book();
  ui.render();
  expect(ui.action()?.disabled).toBe(true);
  expect(gameState.applyRingDrillsResult(hero().id).cashEarned).toBe(0);
  expectOneReward(before);
});

test('a real loss replenishes once; multiple completed matches do not bank practice', () => {
  const ui = buildGym();
  completePractice();
  for (let i = 0; i < 3; i++) gameState.applyMatchDefeat(book());
  expect(conditioningStamina(gameState.data, hero().id)).toBe(0);
  const before = rewardSnapshot();
  ui.render();
  expect(ui.action()?.disabled).toBe(false);
  completePractice();
  expect(gameState.data.gymDrillAtMatch).toBe(3);
  expectOneReward(before);
  expect(gameState.applyRingDrillsResult(hero().id).cashEarned).toBe(0);
  expectOneReward(before);
});

test('a real victory also replenishes once and battle-time or rival clicks cannot consume the captain practice', () => {
  const ui = buildGym();
  completePractice();
  gameState.applyMatchVictory(book(), { totalTurns: 3, totalMoves: 2, crowdHype: 10, remainingHpRatio: 0.8 });
  ui.render();
  const before = rewardSnapshot();
  gameState.screen = 'battle';
  expect(gameState.applyRingDrillsResult(hero().id).cashEarned).toBe(0);
  expect(rewardSnapshot()).toEqual(before);
  gameState.screen = 'playing';
  const rival = gameState.data.rivalStables[0].memberIds[0];
  expect(gameState.applyRingDrillsResult(rival).cashEarned).toBe(0);
  expect(rewardSnapshot()).toEqual(before);
  ui.render();
  completePractice();
  expectOneReward(before);
  expect(gameState.data.gymDrillAtMatch).toBe(1);
});

test('older career without marker receives one current practice, not accumulated past matches', () => {
  gameState.data.wins = 3;
  gameState.data.losses = 2;
  const saved = structuredClone(gameState.data);
  expect(saved.gymDrillAtMatch).toBeUndefined();
  expect(restoreGymCareer(saved)).toBe(true);
  gameState.data = saved;
  expect(canRunGymDrill(saved, hero().id)).toBe(true);
  const before = rewardSnapshot();
  expect(completePractice().cashEarned).toBe(0);
  expect(gameState.data.gymDrillAtMatch).toBe(5);
  expect(gameState.applyRingDrillsResult(hero().id).cashEarned).toBe(0);
  expectOneReward(before);
});

test('the non-gym training method preserves its original repeatable reward and no gym marker', () => {
  gameState.data.gym = false;
  const before = rewardSnapshot();
  expect(gameState.applyRingDrillsResult(hero().id).cashEarned).toBe(16);
  expect(gameState.applyRingDrillsResult(hero().id).cashEarned).toBe(16);
  expect(rewardSnapshot()).toEqual({
    cash: before.cash + 32,
    maxSta: before.maxSta + 12,
    maxHp: before.maxHp + 20,
    training: before.training + 2,
    xp: before.xp,
  });
  expect(gameState.data.gymDrillAtMatch).toBeUndefined();
});

test('unfinished practice stays retryable on reload and gives no reward', () => {
  const before = rewardSnapshot();
  const ticket = practiceTicket(gameState, hero().id, challenge)!;
  const saved = structuredClone(gameState.data);
  gameState.data = saved;
  expect(canRunGymDrill(saved, hero().id)).toBe(true);
  expect(awardPractice(gameState, ticket, { ...startProgress(challenge), outcome: 'success' })).toBeUndefined();
  expect(practiceTicket(gameState, hero().id, challenge)).toBeDefined();
  expect(conditioningStamina(saved, hero().id)).toBe(0);
  expect(rewardSnapshot()).toEqual(before);
});

test('bell receipt shows current conditioning and actual max stamina until a match is settled; reload and booking do not consume it', () => {
  const w = hero();
  const unit = { templateId: w.id, maxSta: w.maxSta + 6 };
  expect(gymConditioningReceipt(gameState.data, unit)).toBeUndefined();
  completePractice();
  const expected = `Conditioning +6 stamina · ${unit.maxSta} max this match. Expires when the bout ends, not on booking.`;
  expect(gymConditioningReceipt(gameState.data, unit)).toBe(expected);
  const saved = structuredClone(gameState.data);
  expect(restoreGymCareer(saved)).toBe(true);
  gameState.data = saved;
  const match = book();
  expect(gymConditioningReceipt(gameState.data, unit)).toBe(expected);
  expect(gymConditioningReceipt(gameState.data, { templateId: match.rivals[0].id, maxSta: 100 })).toBeUndefined();
  gameState.applyMatchDefeat(match);
  expect(gymConditioningReceipt(gameState.data, unit)).toBeUndefined();
  expect(canRunGymDrill(gameState.data, unit.templateId)).toBe(true);
});
