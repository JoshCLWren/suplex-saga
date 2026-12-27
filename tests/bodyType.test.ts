import { describe, expect, it } from 'vitest';
import { ALL_WRESTLER_LIST } from '../src/data/roster';
import {
  BODY_BUILDS,
  generateDeterministicAppearance,
  randomizeAppearancePart,
} from '../src/systems/characterRenderer';
import { MAIN_STYLE } from '../src/data/styles';
import type { Archetype } from '../src/types';

const TYPES = Object.keys(MAIN_STYLE) as Archetype[];

describe('body type is not locked to wrestler type', () => {
  it.each(TYPES)('a %s can turn up with any of the four bodies', (type) => {
    const seen = new Set(Array.from({ length: 2000 }, (_, i) => generateDeterministicAppearance(i + 1, type).build));
    expect([...seen].sort()).toEqual([...BODY_BUILDS].sort());
  });

  it('the roster has types whose men do not all share a body', () => {
    const builds = new Map<Archetype, Set<string>>();
    for (const w of ALL_WRESTLER_LIST) {
      builds.set(w.archetype, (builds.get(w.archetype) ?? new Set()).add(w.appearance.build));
    }
    const mixed = [...builds].filter(([, set]) => set.size > 1);
    expect(mixed.length).toBeGreaterThan(builds.size / 2);
  });

  it('the body button can take any man to any body', () => {
    for (const { appearance } of ALL_WRESTLER_LIST) {
      const reached = new Set([appearance.build]);
      for (let i = 0; i < 200; i++) reached.add(randomizeAppearancePart(appearance, 'build').appearance.build);
      expect(reached.size).toBe(BODY_BUILDS.length);
    }
  });
});
