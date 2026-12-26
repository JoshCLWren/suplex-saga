import { describe, expect, it } from 'vitest';
import { fightsAllowed } from '../src/systems/brawl';

describe('fights on the map', () => {
  it('are off in the jail and the bank and on everywhere else', () => {
    for (const room of ['jail', 'bank']) expect(fightsAllowed(room)).toBe(false);
    for (const room of ['dojo', 'arena', 'streets', 'grocery']) expect(fightsAllowed(room)).toBe(true);
  });
});
