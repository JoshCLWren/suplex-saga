import { describe, expect, it, vi } from 'vitest';
import { tapAlly } from '../src/scenes/dojo/stablemateTap';
import { say } from '../src/scenes/dojo/encounters';
import { stablemateLine } from '../src/systems/stablemateLine';
import { WRESTLER_TEMPLATES, ALL_WRESTLER_LIST } from '../src/data/roster';
import { getPairKey } from '../src/systems/relationships';
import type { SaveData } from '../src/types';

vi.mock('../src/scenes/dojo/encounters', () => ({ say: vi.fn() }));
vi.mock('../src/systems/gameState', () => ({ gameState: { data: { rosterIds: [], wrestlers: {} } } }));

const [captain, mate, other] = ALL_WRESTLER_LIST.map((w) => w.id);
const save = (state: object = {}, relationships: object = {}): SaveData =>
  ({
    rosterIds: [captain, mate, other],
    wrestlers: { [mate]: { id: mate, injuries: [], neckInjury: false, loyalty: 60, promises: [], ...state } },
    relationships,
  }) as unknown as SaveData;

const bad = (a: string, b: string) => ({ [getPairKey(a, b)]: { affinity: -40, grudgeLevel: 0 } });

describe('what a stablemate says', () => {
  it('leads with his injuries, then doubts about the stable', () => {
    expect(stablemateLine(save({ injuries: ['bruised_ribs'], loyalty: 10 }), mate)).toContain('ribs');
    expect(stablemateLine(save({ loyalty: 10 }), mate)).toContain('belong');
  });

  it('counts down a promise', () => {
    expect(stablemateLine(save({ promises: [{ matchesLeft: 1 }] }), mate)).toContain('1 match left');
  });

  it('goes by his loyalty when nothing else is wrong', () => {
    expect(stablemateLine(save({ loyalty: 40 }), mate)).toContain('wins');
    expect(stablemateLine(save({ loyalty: 90 }), mate)).toContain('to the end');
    expect(stablemateLine(save(), mate)).toContain('Ready');
  });

  it('names the man he is feuding with, or you', () => {
    expect(stablemateLine(save({}, bad(mate, other)), mate)).toBe(`Keep ${WRESTLER_TEMPLATES[other].name} away from me.`);
    expect(stablemateLine(save({}, bad(mate, captain)), mate)).toContain('You and me');
  });

  it('breaks up his fight instead of talking', () => {
    const emit = vi.fn();
    const fight = { fighterAId: mate, fighterBId: other };
    const dojo = { activeInfighting: fight, game: { events: { emit } } };
    tapAlly(dojo as never, { wrestlerId: mate } as never);
    expect(emit).toHaveBeenCalledWith('dojo-infighting', fight);
    expect(say).not.toHaveBeenCalled();
  });
});
