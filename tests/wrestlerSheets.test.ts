import { describe, expect, it } from 'vitest';
import { staleSheets } from '../src/systems/wrestlerSheets';

describe('staleSheets', () => {
  const known = ['a', 'b', 'c', 'd', 'e']; // least recently asked for first

  it('frees the oldest sheets nobody is showing and keeps the spares', () => {
    expect(staleSheets(known, new Set(['b']), 2)).toEqual(['a', 'c']);
  });

  it('never frees a sheet that is on screen', () => {
    expect(staleSheets(known, new Set(known), 0)).toEqual([]);
  });

  it('frees nothing while there are fewer idle sheets than spares', () => {
    expect(staleSheets(known, new Set(['a']), 4)).toEqual([]);
  });
});
