import { describe, expect, it } from 'vitest';
import { fightsAllowed } from '../src/systems/brawl';

describe('fights on the map', () => {
  it('are off in the jail and on everywhere else', () => {
    expect(fightsAllowed('jail')).toBe(false);
    for (const room of ['dojo', 'arena', 'streets', 'bank', 'grocery']) expect(fightsAllowed(room)).toBe(true);
  });
});
