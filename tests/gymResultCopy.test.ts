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
  const final = actualVictory();
  expect(final.earned.gymChapterCompleted).toBe(true);
  expect(final.html).toContain('CHAPTER 1 COMPLETE!');
  expect(final.html).toContain('You are the Gym Champion.');
  expect(final.html).toContain('CONTINUE TO GYM');
  expect(final.html).not.toContain('NEW CHAMPION!!');
  expect(gameState.getNextObjectiveText()).toContain('Train or rematch');
  expect(gameState.getTitleHolder('singles').holderIds).toEqual([]);
  const rematch = actualVictory();
  expect(rematch.earned.gymChapterCompleted).toBeUndefined();
  expect(rematch.html).not.toContain('CHAPTER 1 COMPLETE!');
  expect(gymLadder(gameState.data).complete).toBe(true);
});
