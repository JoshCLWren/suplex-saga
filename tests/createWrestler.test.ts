import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
});

const { ALL_WRESTLER_LIST, WRESTLER_TEMPLATES, restoreWrestlerTemplate, shuffleWrestlerTemplate } = await import('../src/data/roster');
const { getMatchups, getStyleEffectiveness, MAIN_STYLE } = await import('../src/data/styles');
const { cleanName } = await import('../src/ui/createWrestler');
const id = ALL_WRESTLER_LIST[0].id;

describe('making your own wrestler', () => {
  beforeEach(() => store.clear());

  it('gives him the style of the type that was picked, every time', () => {
    for (let i = 0; i < 40; i++) {
      expect(shuffleWrestlerTemplate(id, 'High-Flyer').styles).toEqual(['High Flyer']);
    }
  });

  it('lists matchups that hold up in the ring', () => {
    for (const style of Object.values(MAIN_STYLE)) {
      const { strong, weak } = getMatchups([style]);
      expect(strong.length + weak.length).toBeGreaterThan(0);
      for (const s of strong) expect(getStyleEffectiveness([style], [s]).multiplier).toBeGreaterThanOrEqual(2);
      for (const s of weak) expect(getStyleEffectiveness([s], [style]).multiplier).toBeGreaterThanOrEqual(2);
    }
  });

  it('keeps a typed name safe to show, and falls back when it is empty', () => {
    expect(cleanName('  Josh Hammer ', 'X')).toBe('Josh Hammer');
    expect(cleanName('<img src=x>', 'X')).not.toContain('<');
    expect(cleanName('   ', 'Fallback')).toBe('Fallback');
    expect(cleanName('A'.repeat(90), 'X').length).toBeLessThanOrEqual(22);
  });

  it('puts the saved wrestler back after a reload', () => {
    const hero = structuredClone(shuffleWrestlerTemplate(id, 'Giant'));
    hero.name = 'Josh Hammer';
    shuffleWrestlerTemplate(id, 'Brawler');
    restoreWrestlerTemplate(hero);
    expect(WRESTLER_TEMPLATES[id].name).toBe('Josh Hammer');
    expect(WRESTLER_TEMPLATES[id].archetype).toBe('Giant');
  });
});
