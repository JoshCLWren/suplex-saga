import { INDIE_SINGLES_HALL } from '../src/data/indieDebut';
import { gymLadder } from '../src/systems/gymLadder';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { renderBattleUI } from '../src/ui/screens/battleHud';
import type { BattleUISnapshot } from '../src/scenes/battle/types';
import { gameState } from '../src/systems/gameState';
import { makeGymCareer } from '../src/systems/state/firstGym';
import { FIRST_GYM_STARTERS } from '../src/data/firstGym';
import { WRESTLER_TEMPLATES } from '../src/data/roster';

vi.mock('../src/scenes/BattleScene', () => ({ getInjuryLabel: vi.fn() }));
vi.mock('../src/systems/audio', () => ({ sound: { isMuted: () => false, playSfx: vi.fn() } }));

beforeEach(() => {
  vi.stubGlobal('document', { getElementById: () => null });
  const hero = structuredClone(WRESTLER_TEMPLATES.rocco);
  [hero.appearance.model, hero.name] = FIRST_GYM_STARTERS[0];
  gameState.data = makeGymCareer(hero, 'Result copy test');
  vi.spyOn(gameState, 'saveNow').mockResolvedValue();
  vi.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function actualVictory() {
  const s = gameState.data.rivalStables.find((r) => r.id === gymLadder(gameState.data).next?.stable)!;
  const match = gameState.createMatchAgainstWrestler(s.memberIds[0], s.id, { forcedFormat: '1v1' });
  if (!match) throw Error('ordinary singles rejected');
  expect(match.venueName).toBe(INDIE_SINGLES_HALL);
  expect(match.isChampionship).toBeFalsy();
  expect(match.titleTier).toBeUndefined();
  const earned = gameState.applyMatchVictory(match, {
    totalTurns: 3,
    totalMoves: 2,
    crowdHype: 10,
    remainingHpRatio: 0.8,
  });
  const snapshot: BattleUISnapshot = {
    match,
    phase: 'victory',
    exchange: 3,
    activeUnitUid: null,
    players: [],
    rivals: [],
    crowdHype: 10,
    logText: 'Victory',
    gauntletEliminations: 0,
    gauntletTotal: 0,
    result: { ...earned, victory: true, isChampionship: false, isGauntlet: false },
  };
  // Render the actual result modal from the real settlement. No simulated result text.
  const root = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  Reflect.apply(renderBattleUI, undefined, [
    {
      battleSnap: snapshot,
      battleTargetUid: null,
      game: { events: { emit: vi.fn() } },
      getBattleScene: () => null,
      lastBattleLayoutKey: '',
      menuFits: 8,
      menuPage: 0,
      menuTurnKey: '',
      root,
    },
  ]);
  return { earned, html: root.innerHTML };
}

test('actual first gym win above title threshold shows real popularity, not an inaccessible title promise', () => {
  gameState.data.popularity = 100;
  const rankBefore = gameState.data.playerRankPoints;
  const { earned, html } = actualVictory();
  expect(gameState.data.popularity).toBeGreaterThan(100);
  expect(gameState.data.playerRankPoints).toBe(rankBefore + 65);
  expect(earned.popSummary.unlockedTitleShots).toEqual([]);
  expect(gameState.getTitleHolder('singles').holderIds).toEqual([]);
  expect(gameState.data.titleShots.singles).toBe(false);
  expect(html).toContain('Close, varied, noisy matches rate higher.');
  expect(html).toContain('Your popularity is tracked in the gym.');
  expect(html).not.toContain('Popularity gets you title shots.');
  expect(html).not.toContain('You earned a title shot:');
  expect(html).toContain('+' + earned.popSummary.popularityGain + ' popularity');
});

test('the legacy non-gym victory still displays actual popularity title eligibility and unlock receipt', () => {
  gameState.data.gym = false;
  gameState.data.popularity = 100;
  const { earned, html } = actualVictory();
  expect(earned.popSummary.unlockedTitleShots).toContain('singles');
  expect(gameState.data.titleShots.singles).toBe(true);
  expect(html).toContain('Popularity gets you title shots.');
  expect(html).toContain('You earned a title shot: singles');
  expect(html).not.toContain('Your popularity is tracked in the gym.');
});

test('the final ordinary gym win shows the chapter milestone once, not a physical title', () => {
  const count = gymLadder(gameState.data).challengers.length;
  expect(gameState.getNextObjectiveText()).toContain('Defeat next challenger:');
  for (let i = 0; i < count - 1; i++) {
    const ordinary = actualVictory();
    expect(ordinary.earned.gymChapterCompleted).toBeUndefined();
    expect(ordinary.html).not.toContain('CHAPTER 1 COMPLETE!');
  }
  expect(gameState.getNextObjectiveText()).not.toContain('Smoky Indie Hall');
  const final = actualVictory();
  expect(final.earned.gymChapterCompleted).toBe(true);
  expect(final.html).toContain('CHAPTER 1 COMPLETE!');
  expect(final.html).toContain('You are the Gym Champion.');
  expect(final.html).toContain('CONTINUE TO GYM');
  expect(final.html).not.toContain('NEW CHAMPION!!');
  expect(gameState.getNextObjectiveText()).toContain('Book your road debut at Smoky Indie Hall');
  expect(gameState.getTitleHolder('singles').holderIds).toEqual([]);
  const rematch = actualVictory();
  expect(rematch.earned.gymChapterCompleted).toBeUndefined();
  expect(rematch.html).not.toContain('CHAPTER 1 COMPLETE!');
  expect(gymLadder(gameState.data).complete).toBe(true);
});

test('practice intro and result reuse the shared panel without career odds, payouts, cheats or false loss', () => {
  const s = gameState.data.rivalStables.find((r) => r.id === gymLadder(gameState.data).next?.stable)!;
  const match = gameState.createMatchAgainstWrestler(s.memberIds[0], s.id, { forcedFormat: '1v1' })!;
  match.practice = { challengeId: 'jab_and_move', interval: 0 };
  const snapshot: BattleUISnapshot = {
    match,
    phase: 'intro',
    exchange: 1,
    activeUnitUid: null,
    players: [],
    rivals: [],
    crowdHype: 20,
    logText: 'Practice',
    gauntletEliminations: 0,
    gauntletTotal: 0,
    practice: {
      challengeId: 'jab_and_move',
      title: 'Jab and move',
      phase: 1,
      totalPhases: 2,
      coachName: 'Esteban Cienfuegos',
      coachSays: 'Land three different strikes.',
      suggestions: ['quick_jabs', 'body_kick', 'knife_edge_chop'],
      objective: { kind: 'landDistinct', moves: ['quick_jabs', 'body_kick', 'knife_edge_chop'], count: 3 },
      count: 0,
      exchange: 0,
      exchangeCap: 12,
      outcome: 'active',
    },
  };
  const root = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  const ui = {
    battleSnap: snapshot,
    battleTargetUid: null,
    game: { events: { emit: vi.fn() } },
    getBattleScene: () => null,
    lastBattleLayoutKey: '',
    menuFits: 8,
    menuPage: 0,
    menuTurnKey: '',
    root,
  };
  const render = () => Reflect.apply(renderBattleUI, undefined, [ui]);
  render();
  expect(root.innerHTML).toContain('Start Practice');
  expect(root.innerHTML).toContain('Coach Esteban:');
  expect(root.innerHTML).not.toContain('Phase 1/2');
  expect(root.innerHTML).not.toContain('Shake Hands');
  expect(root.innerHTML).not.toContain('Attack Before Bell');
  expect(root.innerHTML).not.toContain('Ring the Bell');
  snapshot.phase = 'defeat';
  snapshot.practice!.outcome = 'defeat';
  snapshot.result = {
    victory: false,
    finishText: 'Coach wins this practice.',
    cashEarned: 0,
    xpEarned: 0,
    levelUps: [],
    isChampionship: false,
    isGauntlet: false,
  };
  render();
  expect(root.innerHTML).toContain('PRACTICE ENDED');
  expect(root.innerHTML).toContain('BACK TO GYM / RETRY');
  expect(root.innerHTML).not.toContain('Lost <strong');
  snapshot.phase = 'victory';
  snapshot.practice!.outcome = 'success';
  snapshot.result = { ...snapshot.result, victory: true, xpEarned: 14, practiceReward: { xp: 14, stamina: 6 } };
  render();
  expect(root.innerHTML).toContain('+14 XP · +6 stamina');
  expect(root.innerHTML).not.toContain('Earned <strong');
});
