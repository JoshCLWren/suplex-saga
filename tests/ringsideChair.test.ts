import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));

import { canGrabChair, chairCaught, rivalGrabsChair } from '../src/scenes/battle/ringsideChair';
import type { CheatingBout } from '../src/scenes/battle/cheating';
import type { CombatUnit } from '../src/scenes/battle/types';
import { gameState } from '../src/systems/gameState';

const man = (team: 'player' | 'rival') => ({ uid: team, team }) as CombatUnit;
const bout = (match: object = {}, over: object = {}) =>
  ({ match, outside: new Set(['player', 'rival']), blind: null, ...over }) as unknown as CheatingBout;

afterEach(() => {
  vi.restoreAllMocks();
  gameState.data.activeManagerId = null;
});

describe('the chair by the ring', () => {
  it('is there for a man out on the floor, and not for one in the ring', () => {
    expect(canGrabChair(bout(), man('player'))).toBe(true);
    expect(canGrabChair(bout({}, { outside: new Set() }), man('player'))).toBe(false);
  });

  it('is not there in a brawl on the map or a battle royal', () => {
    expect(canGrabChair(bout({ areaMatchType: 'street_fight' }), man('player'))).toBe(false);
    expect(canGrabChair(bout({ isGauntlet: true }), man('player'))).toBe(false);
  });

  it('tempts only a Dirty Heel where a chair breaks the rules, and any rival where there are none', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const clean = { ...man('rival'), styles: ['Technician'] } as CombatUnit;
    const heel = { ...man('rival'), styles: ['Dirty Heel'] } as CombatUnit;
    expect(rivalGrabsChair(bout(), clean)).toBe(false);
    expect(rivalGrabsChair(bout(), heel)).toBe(true);
    expect(rivalGrabsChair(bout({ isHardcore: true }), clean)).toBe(true);
    expect(rivalGrabsChair(bout({ isSteelCage: true }), clean)).toBe(true);
  });

  it('can get your man disqualified, less often with a manager working the referee', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.2);
    expect(chairCaught(bout(), man('player'))).toBe(true);
    let seen = 0;
    let distracted = 0;
    for (let i = 0; i < 100; i++) {
      vi.spyOn(Math, 'random').mockReturnValue(i / 100);
      gameState.data.activeManagerId = null;
      if (chairCaught(bout(), man('player'))) seen++;
      gameState.data.activeManagerId = 'viper_vance';
      if (chairCaught(bout(), man('player'))) distracted++;
    }
    expect(distracted).toBeLessThan(seen);
  });

  it('is never punished where there are no rules', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(chairCaught(bout({ isHardcore: true }), man('player'))).toBe(false);
    expect(chairCaught(bout({}), man('rival'))).toBe(true);
  });
});
