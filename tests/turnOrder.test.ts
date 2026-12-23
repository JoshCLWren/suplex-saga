import { describe, expect, it } from 'vitest';
import { alternateTurns, manForTurn, rateMatch, TURNS_BEFORE_TAG } from '../src/systems/matchRules';

const man = (uid: string, onApron: boolean, over: { canLeave?: boolean; turnsIn?: number } = {}) => ({ uid, onApron, canLeave: true, turnsIn: 0, ...over });

describe('turn order', () => {
  it('gives a lone man as many turns as the three he is fighting', () => {
    const order = alternateTurns(['a', 'b', 'c'], ['x']);
    expect(order).toEqual(['a', 'x', 'b', 'x', 'c', 'x']);
  });

  it('keeps the man in the ring until he has had his turns, then tags the next one', () => {
    expect(manForTurn([man('a', false, { turnsIn: 1 }), man('b', true)])).toBe('a');
    expect(manForTurn([man('a', false, { turnsIn: TURNS_BEFORE_TAG }), man('b', true)])).toBe('b');
    expect(manForTurn([man('a', true), man('b', false, { turnsIn: TURNS_BEFORE_TAG })])).toBe('a');
  });

  it('does not let a partner replace a man who is down', () => {
    expect(manForTurn([man('a', false, { turnsIn: 5, canLeave: false }), man('b', true)])).toBe('a');
  });
});

describe('match rating', () => {
  it('saves five stars for a close, long, varied, loud match', () => {
    expect(rateMatch({ crowdHype: 100, winnerHpRatio: 0.1, exchanges: 10, differentMoves: 10, nearFalls: 3 })).toBe(5);
    expect(rateMatch({ crowdHype: 100, winnerHpRatio: 0.8, exchanges: 4, differentMoves: 4, nearFalls: 0 })).toBeLessThanOrEqual(2);
    expect(rateMatch({ crowdHype: 0, winnerHpRatio: 1, exchanges: 1, differentMoves: 1, nearFalls: 0 })).toBe(1);
  });
});
