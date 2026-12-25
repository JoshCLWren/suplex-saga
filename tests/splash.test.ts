import { describe, expect, it } from 'vitest';
import { ALL_WRESTLER_LIST } from '../src/data/roster';

describe('top rope', () => {
  it('gives every wrestler exactly one splash', () => {
    for (const w of ALL_WRESTLER_LIST) {
      expect(w.moves.filter((m) => m.name === 'Top Rope Splash'), w.name).toHaveLength(1);
    }
  });
});
