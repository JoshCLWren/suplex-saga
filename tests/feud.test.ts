import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapFightDojo } from '../src/scenes/dojo/mapFight';
import { countScuffleBlow } from '../src/scenes/dojo/scuffle';
import type { RovingWrestlerEntity } from '../src/scenes/dojo/types';
import { bookGrudge, cleanGrudges, SCUFFLE_BLOWS, settleGrudges } from '../src/systems/feud';
import { gameState } from '../src/systems/gameState';
import { grudgeRowsHtml } from '../src/ui/screens/grudges';

// The map's drawing helpers need a browser, and these tests are about what the scuffle decides
vi.mock('../src/scenes/dojo/mapFight', () => ({ showOverworldFloat: () => {}, updateEntityHpBar: () => {} }));

function man(wrestlerId: string, extra: Partial<RovingWrestlerEntity> = {}): RovingWrestlerEntity {
  const look = { sprite: { setFrame: () => {}, x: 0, y: 0 }, stableId: null, hp: 100, maxHp: 100 };
  return { ...look, wrestlerId, hostileTo: 'player', owes: 0, ...extra } as unknown as RovingWrestlerEntity;
}

function scene(...men: RovingWrestlerEntity[]): MapFightDojo {
  const game = { events: { emit: () => true } };
  return { rovingWrestlers: men, game, people: 1 } as unknown as MapFightDojo;
}

describe('a street fight starts a feud (#172)', () => {
  const rivalId = () => gameState.data.rivalStables[0].memberIds[0];
  beforeEach(() => {
    gameState.data.grudges = [];
  });

  it('is broken up after a few blows, stops everyone and books one grudge match', () => {
    const rival = man(rivalId());
    const friend = man('friend', { isAlly: true, hostileTo: rival.wrestlerId });
    const dojo = scene(rival, friend);
    for (let i = 1; i < SCUFFLE_BLOWS; i++) expect(countScuffleBlow(dojo, rival)).toBe(false);
    expect(gameState.data.grudges).toEqual([]);
    expect(countScuffleBlow(dojo, rival)).toBe(true);
    expect([rival.hostileTo, friend.hostileTo]).toEqual([null, null]);
    for (let i = 0; i < SCUFFLE_BLOWS; i++) countScuffleBlow(dojo, rival);
    expect(gameState.data.grudges).toEqual([{ wrestlerId: rival.wrestlerId, stableId: null }]);
  });

  it('books nothing for a heckler borrowing a face', () => {
    const fan = man(rivalId(), { isFan: true });
    for (let i = 0; i < SCUFFLE_BLOWS; i++) countScuffleBlow(scene(fan), fan);
    expect(gameState.data.grudges).toEqual([]);
  });

  it('lists the grudge in the ring until a match against him settles it', () => {
    bookGrudge(gameState.data, rivalId(), null);
    expect(grudgeRowsHtml()).toContain(`data-grudge="${rivalId()}"`);
    settleGrudges(gameState.data, [{ id: rivalId() }]);
    expect(grudgeRowsHtml()).toBe('');
  });

  it('keeps only well-formed grudges from a save', () => {
    expect(cleanGrudges(undefined)).toEqual([]);
    expect(cleanGrudges([{ wrestlerId: 'a', stableId: 3 }, null, {}])).toEqual([{ wrestlerId: 'a', stableId: null }]);
  });
});
