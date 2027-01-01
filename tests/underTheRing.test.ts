import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));

import { canReachUnder, underOptions, reachUnder, rivalReachesUnder } from '../src/scenes/battle/underTheRing';
import { readFileSync } from 'node:fs';
import { matchFiles } from '../src/data/moveFile/catalogue';
import { readMove } from '../src/data/moveFile/check';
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

  it('only draws affordable, playable swings; an empty reach does not use its one attempt', async () => {
    const a = { ...man('player'), stance: 'up' as const, sta: 50, maxSta: 50, momentum: 100 };
    const b = { ...man('rival'), stance: 'up' as const, hp: 100, maxHp: 100 };
    const scene = bout({ isHardcore: true }, { hasRopes: () => false });
    expect(underOptions(scene, a, b)).toEqual([]);
    await reachUnder(scene, a, b);
    expect(canReachUnder(scene, a)).toBe(true);
    const parsed = readMove(JSON.parse(readFileSync('tests/fixtures/legacy-grapple-ready.json', 'utf8')));
    if (!parsed.ok) throw Error(parsed.problems.join('; '));
    const ready = { ...parsed.move, id: 'bamboo_cane', name: 'Bamboo Cane' };
    try {
      expect(matchFiles.put(ready).ok).toBe(true);
      expect(underOptions(scene, a, b).map(({ weapon }) => weapon.id)).toEqual(['bamboo_cane']);
      expect(underOptions(scene, { ...a, sta: 0 }, b)).toEqual([]);
    } finally {
      matchFiles.remove(ready.id);
    }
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
