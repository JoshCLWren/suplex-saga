import { describe, expect, it } from 'vitest';
import { ALL_WRESTLER_LIST } from '../src/data/roster';
import { PITCH, alliedWith, pitchToMake, queuePitch, shakeOnIt, turnDown } from '../src/systems/stablePitch';
import type { SaveData } from '../src/types';

const [captain, man] = ALL_WRESTLER_LIST.map((t) => t.id);
const here = () => false;

const save = (over: Partial<SaveData> = {}) =>
  ({
    stableName: 'Mine',
    wins: 4,
    losses: 1,
    rosterIds: [captain],
    rivalStables: [{ id: 's', name: 'Theirs', memberIds: [man] }],
    recentNews: [],
    relationships: {},
    ...over,
  }) as unknown as SaveData;

const asked = (over: Partial<SaveData> = {}) => {
  const data = save(over);
  queuePitch(data, 's', man);
  return data;
};

describe("a stable's pitch after a run-in", () => {
  it('waits for the map, and for a man who is away', () => {
    const data = asked();
    expect(pitchToMake(data, here)).toEqual({ stableId: 's', wrestlerId: man });
    expect(pitchToMake(data, () => true)).toBeNull();
    expect(data.pitch).toBeDefined();
    expect(pitchToMake(asked({ inJail: true }), here)).toBeNull();
  });

  it('is dropped when the man has left that stable', () => {
    const data = asked();
    data.rivalStables[0].memberIds = [];
    expect(pitchToMake(data, here)).toBeNull();
    expect(data.pitch).toBeUndefined();
  });

  it('keeps that stable off you for the matches agreed, then lapses', () => {
    const data = asked();
    shakeOnIt(data);
    expect(data.pitch).toBeUndefined();
    data.wins += PITCH.matches - 1;
    expect(alliedWith(data, 's')).toBe(true);
    queuePitch(data, 's', man);
    expect(data.pitch).toBeUndefined();
    data.losses += 1;
    expect(alliedWith(data, 's')).toBe(false);
  });

  it('can make an enemy of the man you turn down', () => {
    const cross = asked();
    expect(turnDown(cross, 0)).toBe(true);
    expect(Object.values(cross.relationships)[0].grudgeLevel).toBe(PITCH.grudge);
    const calm = asked();
    expect(turnDown(calm, PITCH.grudgeChance)).toBe(false);
    expect(calm.pitch).toBeUndefined();
    expect(calm.relationships).toEqual({});
  });
});
