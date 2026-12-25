import { describe, expect, it } from 'vitest';
import { makeRingNames } from '../src/data/ringNames';

describe('ring names', () => {
  it('never calls anybody The Devil, and still gives everyone a different name', () => {
    const names = Array.from({ length: 40 }, (_, seed) => makeRingNames(68, seed));
    expect(names.flat()).not.toContain('The Devil');
    for (const list of names) expect(new Set(list).size).toBe(68);
  });
});
