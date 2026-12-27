import { afterEach, describe, expect, it, vi } from 'vitest';
import { apronShoulder, canShoulderIn, rivalShoulders } from '../src/scenes/battle/apronShoulder';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: () => {} } }));
vi.mock('../src/systems/moveRules', async (original) => ({
  ...(await original<typeof import('../src/systems/moveRules')>()),
  landChance: () => 0.5,
  momentumGain: () => 1,
}));
vi.mock('../src/scenes/battle/climbIn', () => ({ climbIn: async () => {} }));
vi.mock('../src/scenes/battle/effects', () => ({
  flashDamage: () => {},
  showFloatingText: () => {},
  spawnImpactBurst: () => {},
}));
vi.mock('../src/scenes/battle/falls', () => ({ addCrowdHype: () => {}, knockDown: () => {}, rollInjury: () => {} }));
vi.mock('../src/scenes/battle/posing', () => ({ setIdleExpression: () => {} }));
vi.mock('../src/scenes/battle/ringside', () => ({
  putOutside: (b: { outside: Set<string> }, u: { uid: string }) => b.outside.delete(u.uid),
}));
vi.mock('../src/scenes/battle/strikes', () => ({ hitDamage: () => ({ dmg: 9 }) }));
vi.mock('../src/scenes/battle/timing', () => ({ tween: async () => {}, wait: async () => {} }));
vi.mock('../src/scenes/battle/unitRules', () => ({ gainMomentum: () => {}, victimOf: () => ({}) }));

const match = { bgKey: 'arena_indie' };
const man = (uid: string, more: object = {}) => ({ uid, stance: 'up', climbing: false, sta: 100, ...more }) as never;
const bout = (outside: string[], ringCount = 0) => ({ match, outside: new Set(outside), ringCount }) as never;

afterEach(() => vi.restoreAllMocks());

describe('a shoulder from the apron (#224)', () => {
  it('is only for a standing man on the floor against a standing man inside', () => {
    expect(canShoulderIn(bout(['a']), man('a'), man('b'))).toBe(true);
    expect(canShoulderIn(bout([]), man('a'), man('b'))).toBe(false);
    expect(canShoulderIn(bout(['a', 'b']), man('a'), man('b'))).toBe(false);
    expect(canShoulderIn(bout(['a']), man('a'), man('b', { stance: 'down' }))).toBe(false);
    expect(canShoulderIn(bout(['a']), man('a'), man('b', { climbing: true }))).toBe(false);
  });

  it('is left alone by a rival who is short of stamina or short of count', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(rivalShoulders(bout(['a']), man('a'), man('b'))).toBe(true);
    expect(rivalShoulders(bout(['a']), man('a', { sta: 5 }), man('b'))).toBe(false);
    expect(rivalShoulders(bout(['a'], 15), man('a'), man('b'))).toBe(false);
  });

  it('gets him back in and hurts the other man, or leaves him out on the floor', async () => {
    const throwIt = async (roll: number) => {
      vi.spyOn(Math, 'random').mockReturnValue(roll);
      const b = {
        match,
        outside: new Set(['a']),
        recentMoves: new Map(),
        usedMoves: new Set(),
        emitSnapshot: () => {},
        finishTurn: vi.fn(),
      };
      const attacker = { uid: 'a', team: 'rival', sta: 50 };
      const target = { uid: 'b', hp: 100, sta: 100 };
      await apronShoulder(b as never, attacker as never, target as never);
      expect(b.finishTurn).toHaveBeenCalledOnce();
      return { out: b.outside.has('a'), sta: attacker.sta, hp: target.hp };
    };
    expect(await throwIt(0)).toEqual({ out: false, sta: 36, hp: 91 });
    expect(await throwIt(0.99)).toEqual({ out: true, sta: 36, hp: 100 });
  });
});
