import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));

import {
  canReachUnder,
  dearestUnder,
  foundUnder,
  rivalReachesUnder,
  UNDER_THE_RING,
} from '../src/scenes/battle/underTheRing';
import { getMove } from '../src/data/moves';
import type { CheatingBout } from '../src/scenes/battle/cheating';
import type { CombatUnit } from '../src/scenes/battle/types';

const man = (team: 'player' | 'rival') => ({ uid: team, team }) as CombatUnit;
const bout = (match: object = {}, over: object = {}) =>
  ({ match, outside: new Set(['player', 'rival']), blind: null, ...over }) as unknown as CheatingBout;

afterEach(() => vi.restoreAllMocks());

describe('what is under the ring', () => {
  it('is in reach only from the floor beside a real ring', () => {
    expect(canReachUnder(bout(), man('player'))).toBe(true);
    expect(canReachUnder(bout({}, { outside: new Set() }), man('player'))).toBe(false);
    expect(canReachUnder(bout({ areaMatchType: 'street_fight' }), man('player'))).toBe(false);
    expect(canReachUnder(bout({ isGauntlet: true }), man('player'))).toBe(false);
  });

  it('can be any of the things there, each with a swing of its own', () => {
    const found = [0, 0.3, 0.6, 0.99].map((roll) => foundUnder(roll));
    expect(found.map((w) => w.id)).toEqual([...UNDER_THE_RING]);
    for (const w of found) expect(getMove(w.name).rules.stamina).toBeLessThanOrEqual(dearestUnder().rules.stamina);
  });

  it('tempts only a Dirty Heel where it breaks the rules, and any rival where there are none', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const clean = { ...man('rival'), styles: ['Technician'] } as CombatUnit;
    const heel = { ...man('rival'), styles: ['Dirty Heel'] } as CombatUnit;
    expect(rivalReachesUnder(bout(), clean)).toBe(false);
    expect(rivalReachesUnder(bout(), heel)).toBe(true);
    expect(rivalReachesUnder(bout({ isHardcore: true }), clean)).toBe(true);
  });
});
