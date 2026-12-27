import { describe, expect, it } from 'vitest';
import { WRESTLER_TEMPLATES } from '../src/data/roster';
import { COURTED_AT_POPULARITY, friends } from '../src/systems/friendlyRunIn';
import { recordConflict } from '../src/systems/relationships';
import type { RivalStable, SaveData } from '../src/types';

const [captain, opponent, stranger, other] = Object.keys(WRESTLER_TEMPLATES);

const stables = [
  { id: 'theirs', name: 'Their lot', memberIds: [opponent] },
  { id: 'third', name: 'Third lot', memberIds: [stranger, other] },
] as RivalStable[];

function world(popularity = 0): SaveData {
  return { rosterIds: [captain], relationships: {}, wrestlers: {}, popularity } as unknown as SaveData;
}

const ask = (data: SaveData, away: string[] = []) =>
  friends(data, stables, 'theirs', [opponent], new Set([captain, opponent]), (id) => away.includes(id));

describe('friendly run-ins (#173)', () => {
  it('nobody runs in for an unknown captain with no enemies of his opponent about', () => {
    expect(ask(world())).toEqual([]);
  });

  it('a man with bad blood against your opponent will run in', () => {
    const data = world();
    recordConflict(data, stranger, opponent, 25);
    expect(ask(data)).toEqual([
      { stableId: 'third', stableName: 'Third lot', wrestlerId: stranger, against: opponent },
    ]);
  });

  it('stables court a captain the crowd knows, but a grudge against your opponent comes first', () => {
    const data = world(COURTED_AT_POPULARITY);
    expect(ask(data).map((f) => f.wrestlerId)).toEqual([stranger, other]);
    recordConflict(data, other, opponent, 25);
    expect(ask(data).map((f) => f.wrestlerId)).toEqual([other]);
  });

  it('leaves out men with bad blood against you, men who are away, and your opponent’s own stable', () => {
    const data = world(COURTED_AT_POPULARITY);
    recordConflict(data, captain, stranger, 25);
    expect(ask(data, [other])).toEqual([]);
  });
});
