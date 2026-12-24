import { describe, expect, it } from 'vitest';
import { getMatchWinner } from '../src/systems/matchRules';
import { ropesTry } from '../src/systems/battleRoyal';
import { buildRoyalMatch } from '../src/data/roster';
import { otherMenFight, ROYAL, whoJoinsIn } from '../src/systems/battleRoyal';
import { getFinishRule } from '../src/systems/matchRules';

describe('battle royal', () => {
  it('puts ten different men in the ring, out only over the top', () => {
    const match = buildRoyalMatch(1, new Set(['bruno']));
    const ids = match.rivals.map((r) => r.id);
    expect(ids).toHaveLength(ROYAL.men - 1);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain('bruno');
    expect(getFinishRule(match)).toBe('over_the_top');
  });

  it('never has a man throw himself out, and leaves a lone man alone', () => {
    const men = ['a', 'b', 'c'];
    for (let i = 0; i < 400; i++) {
      const t = otherMenFight(men);
      if (t) expect(t.thrower).not.toBe(t.victim);
    }
    expect(otherMenFight(['a'], () => 0)).toBeNull();
  });

  it('lets others help or save, but only when somebody is there', () => {
    expect(whoJoinsIn([], () => 0)).toBeNull();
    expect(whoJoinsIn(['a'], () => 0)).toEqual({ man: 'a', assists: true });
    expect(whoJoinsIn(['a'], () => 0.99)).toBeNull();
  });
});

describe('when you have been thrown out', () => {
  const over = { rule: 'over_the_top', fallWonBy: null, playersLeft: 0, lastManStanding: true } as const;

  it('goes on while two or more are left', () => {
    expect(getMatchWinner({ ...over, rivalsLeft: 5 })).toBeNull();
    expect(getMatchWinner({ ...over, rivalsLeft: 2 })).toBeNull();
  });

  it('ends when one man is left', () => {
    expect(getMatchWinner({ ...over, rivalsLeft: 1 })).toBe('rival');
  });

  it('always has two different men go to the ropes', () => {
    for (const roll of [0, 0.3, 0.6, 0.999]) {
      const go = ropesTry(['a', 'b', 'c'], 0.8, () => roll);
      expect(go.thrower).not.toBe(go.victim);
    }
  });
});
