import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { gameState } from '../src/systems/gameState';
import { gymCareerProfile } from '../src/data/gymProfiles';
import { makeGymCareer, restoreGymCareer } from '../src/systems/state/firstGym';
import { gymLadder } from '../src/systems/gymLadder';
import { cleanWinBonus, defeatStake, DIRECT_SINGLES_PURSE, victoryPurse } from '../src/systems/matchPurse';

const metrics = { totalTurns: 3, totalMoves: 2, crowdHype: 10, remainingHpRatio: 0.8 };
function book() {
  const next = gymLadder(gameState.data).next;
  if (!next) throw Error('No gym challenger');
  const match = gameState.createMatchAgainstWrestler(next.id, next.stable, { forcedFormat: '1v1' });
  if (!match) throw Error('Booking failed');
  expect(match.rewardCash).toBe(DIRECT_SINGLES_PURSE);
  return match;
}

beforeEach(() => {
  gameState.data = makeGymCareer(gymCareerProfile('kojiro-sakamoto'), 'Purse test');
  gameState.screen = 'playing';
  vi.spyOn(gameState, 'saveNow').mockResolvedValue();
  vi.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => vi.restoreAllMocks());

test.each([
  { manager: null, salary: 1, ruleBreaker: 0, earned: 120 },
  { manager: 'eddie_vane', salary: 1, ruleBreaker: 0, earned: 162 },
  { manager: 'glamour_gus', salary: 1, ruleBreaker: 0, earned: 72 },
  { manager: 'coach_kowal', salary: 1.15, ruleBreaker: 2, earned: 110 },
  { manager: 'viper_vance', salary: 1.3, ruleBreaker: 5, earned: 78 },
])(
  'preview equals settled cash for $manager at salary $salary and cheat level $ruleBreaker',
  ({ manager, salary, ruleBreaker, earned }) => {
    const d = gameState.data;
    d.activeManagerId = manager;
    d.salaryMultiplier = salary;
    d.ruleBreakerLevel = ruleBreaker;
    const before = d.cash;
    const preview = victoryPurse(d, DIRECT_SINGLES_PURSE, gameState.getRuleBreakerPayoutMultiplier());
    expect(preview.cashEarned).toBe(earned);
    expect(gameState.applyMatchVictory(book(), metrics).cashEarned).toBe(earned);
    expect(d.cash).toBe(before + earned);
    const saved = structuredClone(d);
    expect(restoreGymCareer(saved)).toBe(true);
    expect(saved.cash).toBe(before + earned);
    // Clean goal salary rewards are applied after computing this match's purse.
    expect(victoryPurse(saved, DIRECT_SINGLES_PURSE, gameState.getRuleBreakerPayoutMultiplier()).cashEarned).toBe(
      victoryPurse(d, DIRECT_SINGLES_PURSE, gameState.getRuleBreakerPayoutMultiplier()).cashEarned
    );
  }
);

test.each([
  [110, 28],
  [55, 25],
  [9, 9],
  [0, 0],
])('loss stake %i matches settlement', (cash, stake) => {
  gameState.data.cash = cash;
  expect(defeatStake(cash)).toBe(stake);
  expect(gameState.applyMatchDefeat(book()).cashLost).toBe(stake);
  expect(gameState.data.cash).toBe(cash - stake);
});

test('purse preserves championship/elimination bonuses and applies modifiers in the old order', () => {
  const d = gameState.data;
  d.titles.singles = true;
  d.titles.tag = true;
  d.salaryMultiplier = 1.15;
  d.activeManagerId = 'eddie_vane';
  const p = victoryPurse(d, 120, 0.9, 15);
  expect(p.championBonusCash).toBe(66);
  expect(p.cashEarned).toBe(Math.round(Math.round(Math.round((120 + 15 + 66) * 1.15) * 0.9) * 1.35));
});

test.each([
  { level: 0, cheated: false, bonus: 3 },
  { level: 0, cheated: true, bonus: 0 },
  { level: 2, cheated: false, bonus: 0 },
])('clean-record bonus $bonus mirrors actual settlement', ({ level, cheated, bonus }) => {
  gameState.data.ruleBreakerLevel = level;
  expect(cleanWinBonus(level, cheated)).toBe(bonus);
  // No manager or optional post-bell choice applied to these settlement metrics.
  expect(
    gameState.applyMatchVictory(book(), { ...metrics, cheatedInMatch: cheated, stars: 3 }).popSummary.popularityGain
  ).toBe(21 + bonus);
});
