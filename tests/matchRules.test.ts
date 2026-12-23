import { describe, expect, it } from 'vitest';
import { ALL_WRESTLER_LIST, buildEliminationMatch, shuffleWrestlerTemplate } from '../src/data/roster';
import { createDefaultSave, gameState } from '../src/systems/gameState';
import {
  climbChance,
  crashChance,
  describeWinCondition,
  getFinishRule,
  getMatchWinner,
  isNoDqMatch,
  pinChance,
  pullDownChance,
  rivalCheatChance,
  reversalChance,
  rivalEdge,
  ropeBreakChance,
  softenHit,
  tapOutChance,
  throwOutChance,
} from '../src/systems/matchRules';

const store = new Map<string, string>();
const storage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => store.set(k, v),
  removeItem: (k: string) => store.delete(k),
};
Object.assign(globalThis, { localStorage: storage, window: { localStorage: storage } });

const fresh = { hpRatio: 1, staRatio: 1, down: false };
const worn = { hpRatio: 0.2, staRatio: 0.2, down: false };
const down = { hpRatio: 0, staRatio: 0.5, down: true };

describe('how a match is won', () => {
  it('ends a team match on the first fall', () => {
    expect(getFinishRule({})).toBe('one_fall');
    expect(getMatchWinner({ rule: 'one_fall', fallWonBy: 'player', playersLeft: 2, rivalsLeft: 1 })).toBe('player');
    expect(getMatchWinner({ rule: 'one_fall', fallWonBy: 'rival', playersLeft: 1, rivalsLeft: 2 })).toBe('rival');
    expect(getMatchWinner({ rule: 'one_fall', fallWonBy: null, playersLeft: 2, rivalsLeft: 2 })).toBeNull();
  });

  it('plays an elimination match until one side is gone', () => {
    const state = { rule: getFinishRule({ isElimination: true }), fallWonBy: null, playersLeft: 1 };
    expect(getMatchWinner({ ...state, rivalsLeft: 1 })).toBeNull();
    expect(getMatchWinner({ ...state, rivalsLeft: 0 })).toBe('player');
  });

  it('describes the win condition of every kind of match', () => {
    expect(describeWinCondition({})).toMatch(/first pin or tap-out/i);
    expect(describeWinCondition({ isElimination: true })).toMatch(/every rival/i);
    expect(describeWinCondition({ isGauntlet: true })).toMatch(/over the top rope/i);
    expect(describeWinCondition({ isSteelCage: true })).toMatch(/escape/i);
  });
});

describe('odds', () => {
  it('makes a downed wrestler nearly certain to lose, but never certain', () => {
    for (const odds of [pinChance(down), tapOutChance(down), throwOutChance(down)]) {
      expect(odds).toBeGreaterThanOrEqual(0.9);
      expect(odds).toBeLessThan(1);
    }
  });

  it('never taps a fresh wrestler and taps a worn one more often', () => {
    expect(tapOutChance(fresh)).toBe(0);
    expect(tapOutChance(worn)).toBeGreaterThan(tapOutChance({ ...worn, hpRatio: 0.5 }));
    expect(tapOutChance(worn, { specialist: true })).toBeGreaterThan(tapOutChance(worn));
  });

  it('allows rope breaks only where there are rules, and more with stamina left', () => {
    expect(ropeBreakChance({}, fresh)).toBeGreaterThan(ropeBreakChance({}, worn));
    for (const match of [{ isHardcore: true }, { isSteelCage: true }, { areaMatchType: 'street_fight' as const }]) {
      expect(isNoDqMatch(match)).toBe(true);
      expect(ropeBreakChance(match, fresh)).toBe(0);
    }
  });

  it('lets only Dirty Heels cheat, and only where they can be disqualified', () => {
    expect(rivalCheatChance({}, ['Dirty Heel'])).toBeGreaterThan(0);
    expect(rivalCheatChance({}, ['Technician'])).toBe(0);
    expect(rivalCheatChance({ isHardcore: true }, ['Dirty Heel'])).toBe(0);
  });

  it('makes escaping the cage easier against a worn or downed rival', () => {
    expect(climbChance(worn, true)).toBeGreaterThan(climbChance(fresh, true));
    expect(climbChance(down, true)).toBeGreaterThan(climbChance(worn, true));
    expect(pullDownChance(down)).toBe(0);
  });
});

describe('roster and bookings', () => {
  it('gives every wrestler a hold that can win a match', () => {
    for (const w of ALL_WRESTLER_LIST) expect(w.moves.some((m) => m.submission), w.name).toBe(true);
    expect(shuffleWrestlerTemplate('w_09').moves.some((m) => m.submission)).toBe(true);
  });

  it('gives submission specialists a hold for a finisher', () => {
    for (const w of ALL_WRESTLER_LIST.filter((x) => x.archetype === 'Submissionist')) {
      expect(w.moves[2].submission, w.name).toBe(true);
      expect(w.moves[2].name).toMatch(/crab|armbar|sleeper|lock|crossface|clutch/i);
    }
  });

  it('labels elimination matches and leaves other team matches at one fall', () => {
    gameState.data = createDefaultSave('rocco', 'IRON VANGUARD');
    const match = buildEliminationMatch(gameState.data.rivalStables[0], 1, 3)!;
    expect(match.formatLabel).toBe('3v3 ELIMINATION');
    expect(getFinishRule(match)).toBe('elimination');
    expect(getFinishRule(gameState.createHandicapMatch('handicap_1v2')!)).toBe('one_fall');
  });

  it('declines an elimination match without a partner', () => {
    gameState.data = createDefaultSave('rocco', 'IRON VANGUARD');
    gameState.data.rosterIds = ['rocco'];
    expect(gameState.createEliminationMatch()).toBeNull();
    expect(gameState.lastBookingError).toMatch(/needs 2/);
  });

  it('does not move a title on a disqualification, either way', () => {
    gameState.data = createDefaultSave('rocco', 'IRON VANGUARD');
    const metrics = { totalTurns: 5, totalMoves: 5, crowdHype: 50, remainingHpRatio: 0.5, participatedIds: ['rocco'] };
    const challenge = gameState.createTitleMatch('singles')!;
    gameState.data.titleShots.singles = true;
    gameState.applyMatchVictory(challenge, { ...metrics, byDisqualification: true });
    expect(gameState.data.titles.singles).toBeFalsy();
    expect(gameState.data.titleShots.singles).toBe(true);

    gameState.applyMatchVictory(challenge, metrics);
    expect(gameState.data.titles.singles).toBeTruthy();
    const defense = gameState.createTitleMatch('singles')!;
    gameState.applyMatchDefeat(defense, { byDisqualification: true });
    expect(gameState.data.titles.singles).toBeTruthy();
    gameState.applyMatchDefeat(defense);
    expect(gameState.data.titles.singles).toBeFalsy();
  });
});

describe('difficulty', () => {
  it('starts gentle and gets tougher with every win, up to a limit', () => {
    const first = rivalEdge(0);
    const mid = rivalEdge(5);
    const late = rivalEdge(50);
    expect(first.hp).toBeLessThan(1.2);
    expect(mid.damage).toBeGreaterThan(first.damage);
    expect(mid.hp).toBeGreaterThan(first.hp);
    expect(mid.perfect).toBeGreaterThan(first.perfect);
    expect(late.damage).toBeLessThanOrEqual(1.6);
    expect(late.hp).toBeLessThanOrEqual(1.5);
    expect(late.perfect + late.miss).toBeLessThan(1);
  });

  it('never lets one move flatten a healthy wrestler, but bigger hits still hurt more', () => {
    expect(softenHit(12, 100)).toBe(12);
    expect(softenHit(400, 100)).toBeLessThanOrEqual(40);
    expect(softenHit(200, 100)).toBeGreaterThanOrEqual(softenHit(100, 100));
    expect(softenHit(100, 100)).toBeGreaterThan(softenHit(50, 100));
  });
});

describe('running the ropes and flying', () => {
  const fresh = { hpRatio: 1, staRatio: 1, down: false };
  const tired = { hpRatio: 0.4, staRatio: 0.1, down: false };

  it('is riskier from the top rope, and against a fresh man', () => {
    expect(crashChance('top_rope', fresh, 'good')).toBeGreaterThan(crashChance('ropes', fresh, 'good'));
    expect(crashChance('top_rope', fresh, 'good')).toBeGreaterThan(crashChance('top_rope', tired, 'good'));
  });

  it('rewards good timing and never misses a man who is down', () => {
    expect(crashChance('top_rope', fresh, 'perfect')).toBeLessThan(crashChance('top_rope', fresh, 'good'));
    expect(crashChance('top_rope', fresh, 'miss')).toBeGreaterThan(crashChance('top_rope', fresh, 'good'));
    expect(crashChance('top_rope', { hpRatio: 0, staRatio: 0.5, down: true }, 'miss')).toBe(0);
  });

  it('gives every wrestler one running move and one flying move', () => {
    for (const w of ALL_WRESTLER_LIST) {
      expect(w.moves.filter((m) => m.launch === 'ropes'), w.name).toHaveLength(1);
      expect(w.moves.filter((m) => m.launch === 'top_rope'), w.name).toHaveLength(1);
      expect(w.moves.find((m) => m.kind === 'strike')?.launch, w.name).toBeUndefined();
    }
    const reshuffled = shuffleWrestlerTemplate(ALL_WRESTLER_LIST[20].id);
    expect(reshuffled.moves.filter((m) => m.launch)).toHaveLength(2);
  });

  it('spreads the flying and running moves around the roster', () => {
    const names = (launch: string) =>
      new Set(ALL_WRESTLER_LIST.flatMap((w) => w.moves.filter((m) => m.launch === launch).map((m) => m.name)));
    expect(names('ropes').size).toBeGreaterThanOrEqual(5);
    expect(names('top_rope').size).toBeGreaterThanOrEqual(5);
  });
});

describe('reversals', () => {
  const fresh = { hpRatio: 1, staRatio: 1, down: false };
  const spent = { hpRatio: 0.2, staRatio: 0.1, down: false };

  it('punishes using the same move over and over', () => {
    const chance = (repeats: number) => reversalChance(fresh, { repeats, quality: 'good' });
    expect(chance(0)).toBeLessThan(0.15);
    expect(chance(1)).toBeGreaterThan(chance(0) + 0.1);
    expect(chance(3)).toBeGreaterThan(0.5);
  });

  it('is less likely against a spent man or with perfect timing, and impossible when he is down', () => {
    const opts = { repeats: 2, quality: 'good' as const };
    expect(reversalChance(spent, opts)).toBeLessThan(reversalChance(fresh, opts));
    expect(reversalChance(fresh, { ...opts, quality: 'perfect' })).toBeLessThan(reversalChance(fresh, opts));
    expect(reversalChance({ ...fresh, down: true }, opts)).toBe(0);
  });

  it('lets a first punch or two through', () => {
    expect(reversalChance(fresh, { repeats: 1, quality: 'good', strike: true })).toBe(0);
    expect(reversalChance(fresh, { repeats: 3, quality: 'good', strike: true })).toBeGreaterThan(0.3);
  });
});
