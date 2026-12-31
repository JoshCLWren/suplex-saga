import { describe, expect, it } from 'vitest';
import { OPEN_POOL, applyCast, castWith, drawCast } from '../src/data/openCast';
import { WRESTLER_TEMPLATES } from '../src/data/roster';

describe('the 3D cast', () => {
  it('draws a different character for every wrestler and gives each his name', () => {
    const cast = drawCast();
    expect(cast).toHaveLength(Object.keys(WRESTLER_TEMPLATES).length);
    expect(new Set(cast).size).toBe(cast.length);
    applyCast(cast);
    const names = new Map(OPEN_POOL.map(([id, name]) => [id, name]));
    const men = Object.values(WRESTLER_TEMPLATES);
    expect(men.map((m) => m.appearance.model)).toEqual(cast);
    expect(men.map((m) => m.name)).toEqual(cast.map((id) => names.get(id)));
  });

  it('leaves out everyone the owner excluded', () => {
    const ids = new Set(OPEN_POOL.map(([id]) => id));
    expect(OPEN_POOL).toHaveLength(428);
    expect(ids.size).toBe(OPEN_POOL.length);
    expect(ids.has('kojiro-sakamoto')).toBe(true);
    expect(ids.has('tane-whakatau')).toBe(true);
    expect(ids.has('florian-steinhauer')).toBe(false);
    expect(ids.has('origami-hero-daiki')).toBe(false);
  });

  it('keeps the heavy proof models opt-in instead of introducing them into the random career', () => {
    const cast = drawCast(() => 0.999);
    expect(cast).not.toContain('kojiro-sakamoto');
    expect(cast).not.toContain('tane-whakatau');
    expect(cast).not.toContain('donato-trevino');
    expect(cast).not.toContain('darnell-broadus');
    const chosen = castWith(cast, 'rocco', 'kojiro-sakamoto');
    expect(chosen).toContain('kojiro-sakamoto');
    expect(new Set(chosen).size).toBe(cast.length);
  });

  it('puts the chosen man in the player slot without doubling him', () => {
    const slot = Object.keys(WRESTLER_TEMPLATES).indexOf('rocco');
    const cast = Object.keys(WRESTLER_TEMPLATES).map((_, i) => `m${i}`);
    const next = castWith(cast, 'rocco', cast[(slot + 1) % cast.length]);
    expect(next[slot]).toBe(cast[(slot + 1) % cast.length]);
    expect(new Set(next).size).toBe(next.length);
  });
});
