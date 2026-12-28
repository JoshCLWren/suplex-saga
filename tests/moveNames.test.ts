import { describe, expect, it } from 'vitest';
import { findMove, MOVES } from '../src/data/moves';
import { ALL_WRESTLER_LIST } from '../src/data/roster';

const moves = [...MOVES.values()];

describe('move names', () => {
  it('gives no two moves the same name', () => {
    const names = moves.map((m) => m.name.toLowerCase());
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  it('finds every move by the name it shows', () => {
    const lost = moves.filter((m) => findMove(m.name)?.id !== m.id);
    expect(lost.map((m) => m.name)).toEqual([]);
  });

  it('knows every move a wrestler carries', () => {
    const names = ALL_WRESTLER_LIST.flatMap((w) => w.moves.map((m) => m.name));
    expect(names.filter((n) => findMove(n)?.name !== n)).toEqual([]);
  });

  it('keeps the id of a renamed move, which the art is filed under', () => {
    expect(findMove('Sit-Out Tombstone Slam')?.id).toBe('titan_pile_slam');
    expect(findMove('Michinoku Driver')?.id).toBe('avalanche_driver');
    expect(findMove('Spinebuster')?.id).toBe('iron_spinebuster');
  });
});
