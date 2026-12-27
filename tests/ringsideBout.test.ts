import { describe, expect, it, vi } from 'vitest';
import { canGoOutside, getBestUnlockedTeamMoveForUnit } from '../src/scenes/battle/boutRules';
import { recordFall } from '../src/scenes/battle/falls';
import { manUp } from '../src/scenes/battle/turns';
import { TURNS_BEFORE_TAG } from '../src/systems/matchRules';

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../src/systems/audio', () => ({ sound: { playSfx: () => {} } }));
vi.mock('../src/systems/relationships', async (original) => ({
  ...(await original<typeof import('../src/systems/relationships')>()),
  getUnlockedTeamMoves: () => ({ unlocked: [{ tier: 1, name: 'Double Team' }], chemistry: 50, tierLabel: 'Partners' }),
}));

const match = { bgKey: 'arena_indie' };
const man = (uid: string, more: object = {}) => ({
  uid,
  templateId: uid,
  name: uid,
  team: 'player',
  ko: false,
  down: false,
  climbing: false,
  onApron: false,
  activeSlot: 0,
  stance: 'up',
  turnsIn: 0,
  ...more,
});

describe('tag matches outside the ring (#176)', () => {
  it('counts the legal men, not the partners waiting on the apron', () => {
    const side = () => [man('a'), man('b', { onApron: true, activeSlot: 1 })];
    expect(canGoOutside({ match, players: side(), rivals: side() } as never)).toBe(true);
    // handicap: one legal man against a side with a partner on the apron
    expect(canGoOutside({ match, players: [man('a')], rivals: side() } as never)).toBe(true);
    const both = [man('a'), man('b', { activeSlot: 1 })];
    expect(canGoOutside({ match, players: both, rivals: side() } as never)).toBe(false);
  });

  it('gives a man out on the floor no hand to slap, while the side in the ring can tag', () => {
    const due = man('legal', { turnsIn: TURNS_BEFORE_TAG });
    const partner = man('partner', { onApron: true, activeSlot: 1 });
    const bout = (out: string[]) => ({
      outside: new Set(out),
      hold: null,
      getUnit: (uid: string) => [due, partner].find((m) => m.uid === uid),
    });
    expect(manUp(bout(['legal']) as never, [due, partner] as never)?.uid).toBe('legal');
    expect(manUp(bout(['somebody_else']) as never, [due, partner] as never)?.uid).toBe('partner');
  });

  it('allows no team move while anybody is on the floor', () => {
    const attacker = man('a');
    const players = [attacker, man('b', { onApron: true, activeSlot: 1 })];
    const move = (out: string[]) =>
      getBestUnlockedTeamMoveForUnit({ players, outside: new Set(out) } as never, attacker as never);
    expect(move([])?.partnerUid).toBe('b');
    expect(move(['rival'])).toBeNull();
  });

  it('takes a man beaten on the floor off it and starts the count again', () => {
    const loser = man('a');
    const bout = {
      match: { ...match, isElimination: true },
      players: [loser, man('b', { activeSlot: 1 })],
      rivals: [],
      hold: null,
      outside: new Set(['a']),
      ringCount: 7,
    };
    recordFall(bout as never, 'rival', loser as never, 'counted out', 'countout');
    expect(bout.outside.size).toBe(0);
    expect(bout.ringCount).toBe(0);
  });
});
