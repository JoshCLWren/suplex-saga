import { afterEach, expect, test, vi } from 'vitest';
import { FIRST_GYM_ACTIVE } from '../src/data/firstGym';
import { gymCareerProfile } from '../src/data/gymProfiles';
import { gymLadder } from '../src/systems/gymLadder';
import { gameState } from '../src/systems/gameState';
import { makeGymCareer } from '../src/systems/state/firstGym';

afterEach(() => vi.restoreAllMocks());

test.each(FIRST_GYM_ACTIVE)(
  'chapter ladder for %s follows style advantages, requires wins, and ends at champion',
  (model, name) => {
    const hero = gymCareerProfile(model);
    gameState.data = makeGymCareer(hero, name);
    vi.spyOn(gameState, 'saveNow').mockResolvedValue();
    const initial = gymLadder(gameState.data);
    expect(initial.challengers.length).toBe(FIRST_GYM_ACTIVE.length - 1);
    expect(initial.challengers.map((r) => r.advantage)).toEqual(
      initial.challengers.map((r) => r.advantage).sort((a, b) => b - a)
    );
    expect(initial.complete).toBe(false);
    const first = initial.next!;
    const last = initial.champion!;
    expect(gameState.createMatchAgainstWrestler(last.id, last.stable, { forcedFormat: '1v1' })).toBeNull();
    const book = () => {
      const next = gymLadder(gameState.data).next!;
      const match = gameState.createMatchAgainstWrestler(next.id, next.stable, { forcedFormat: '1v1' });
      if (!match) throw Error('Missing next challenger');
      return match;
    };
    gameState.applyMatchDefeat(book());
    expect(gymLadder(gameState.data).next?.id).toBe(first.id);
    for (const expected of initial.challengers) {
      expect(gymLadder(gameState.data).next?.id).toBe(expected.id);
      const match = book();
      gameState.applyMatchVictory(match, { totalTurns: 4, totalMoves: 3, crowdHype: 20, remainingHpRatio: 0.8 });
    }
    const complete = gymLadder(structuredClone(gameState.data));
    expect(complete.complete).toBe(true);
    expect(complete.next?.id).toBe(last.id);
    expect(book().rivals[0].id).toBe(last.id);
  }
);
