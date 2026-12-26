import { describe, expect, it } from 'vitest';
import { generateRandomStableName, isOldStableName, STABLE_NAMES } from '../src/data/roster';
import { createDefaultSave, renameOldStables } from '../src/systems/gameState';

describe('stable names', () => {
  it('come whole from the list, never a random word mix', () => {
    for (let i = 0; i < 50; i++) expect(STABLE_NAMES).toContain(generateRandomStableName());
  });
  it('are not repeated while unused ones remain', () => {
    const taken = new Set<string>();
    const names = STABLE_NAMES.map(() => generateRandomStableName(taken));
    expect(new Set(names).size).toBe(STABLE_NAMES.length);
  });
  it('rename an old save\u2019s mixed-word rival stables everywhere they are mentioned', () => {
    const save = createDefaultSave();
    save.rivalStables[0].name = 'VOLT CREW';
    save.recentNews = ['2v2: VOLT CREW (Krypton Moen) defeated somebody!'];
    const fixed = renameOldStables(save);
    expect(isOldStableName('VOLT CREW')).toBe(true);
    expect(isOldStableName(fixed.rivalStables[0].name)).toBe(false);
    expect(STABLE_NAMES).toContain(fixed.rivalStables[0].name);
    expect(fixed.recentNews[0]).toContain(fixed.rivalStables[0].name);
  });
});
