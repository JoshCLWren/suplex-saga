import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Math: { Clamp: (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n)) } },
}));
vi.mock('../src/scenes/battle/effects', () => ({
  flashDamage: () => undefined,
  showFloatingText: () => undefined,
  spawnImpactBurst: () => undefined,
  haunt: () => undefined,
  mouthOff: () => undefined,
}));

import { apronDive, canDiveOffApron, rivalDives, type ApronDiveBout } from '../src/scenes/battle/apronDive';
import type { CombatUnit } from '../src/scenes/battle/types';

const man = (team: 'player' | 'rival', over: object = {}) =>
  ({
    uid: team,
    team,
    name: team,
    templateId: 'nobody',
    styles: ['Technician'],
    stance: team === 'player' ? 'up' : 'down',
    hp: 100,
    maxHp: 100,
    sta: 100,
    maxSta: 100,
    momentum: 0,
    strike: 10,
    grapple: 10,
    def: 5,
    activeSlot: 0,
    homeX: 100,
    homeY: 300,
    lieX: 100,
    visibleHeight: 100,
    ...over,
  }) as unknown as CombatUnit;

const where = (match: object = {}, outside: string[] = ['rival']) => ({ match, outside: new Set(outside) }) as never;

function bout(u: CombatUnit, target: CombatUnit) {
  const done = vi.fn();
  const fake = {
    match: {},
    outside: new Set([target.uid]),
    players: [u],
    rivals: [target],
    recentMoves: new Map(),
    usedMoves: new Set(),
    crowdHype: 0,
    totalTurns: 3,
    exchange: 2,
    ringCount: 9,
    phase: 'player_menu',
    logText: '',
    emitSnapshot: () => undefined,
    finishTurn: done,
    layoutArena: () => undefined,
    cameras: { main: { flash: () => undefined, shake: () => undefined } },
    time: { delayedCall: (_ms: number, run: () => void) => run() },
  };
  return { fake: fake as unknown as ApronDiveBout, done };
}

afterEach(() => vi.restoreAllMocks());

describe('the dive off the apron', () => {
  it('is for a man on his feet in the ring with the other out on the floor', () => {
    expect(canDiveOffApron(where(), man('player'), man('rival'))).toBe(true);
    expect(canDiveOffApron(where({}, []), man('player'), man('rival'))).toBe(false);
    expect(canDiveOffApron(where({}, ['rival', 'player']), man('player'), man('rival'))).toBe(false);
    expect(canDiveOffApron(where(), man('player', { stance: 'top' }), man('rival'))).toBe(false);
    expect(canDiveOffApron(where({ areaMatchType: 'street_fight' }), man('player'), man('rival'))).toBe(false);
    expect(canDiveOffApron(where({ isGauntlet: true }), man('player'), man('rival'))).toBe(false);
  });

  it('tempts a high flyer where it would not tempt a big man, and never one who is spent', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.3);
    const target = man('player', { stance: 'down' });
    const inRing = (over: object) => man('rival', { stance: 'up', ...over });
    expect(rivalDives(where({}, ['player']), inRing({ styles: ['High Flyer'] }), target)).toBe(true);
    expect(rivalDives(where({}, ['player']), inRing({ styles: ['Powerhouse'] }), target)).toBe(false);
    expect(rivalDives(where({}, ['player']), inRing({ styles: ['High Flyer'], sta: 5 }), target)).toBe(false);
  });

  it('hurts the man on the floor when it lands, and leaves both out there with the count restarted', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.05);
    const u = man('player');
    const target = man('rival');
    const { fake, done } = bout(u, target);
    await apronDive(fake, u, target);
    expect(target.hp).toBeLessThan(100);
    expect(u.hp).toBe(100);
    expect(u.sta).toBe(84);
    expect([...fake.outside].sort()).toEqual(['player', 'rival']);
    expect(fake.ringCount).toBe(0);
    expect(done).toHaveBeenCalledWith(u);
  });

  it('hurts the diver when he misses, and lays him out on the floor', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    const u = man('player');
    const target = man('rival');
    const { fake } = bout(u, target);
    await apronDive(fake, u, target);
    expect(target.hp).toBe(100);
    expect(u.hp).toBeLessThan(100);
    expect(u.stance).toBe('down');
    expect(fake.outside.has('player')).toBe(true);
  });
});
