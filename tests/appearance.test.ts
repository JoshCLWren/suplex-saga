import { describe, expect, it } from 'vitest';
import { ALL_WRESTLER_LIST, randomizeWrestlerLook } from '../src/data/roster';
import { FACE_ODDS, generateDeterministicAppearance, randomizeAppearancePart } from '../src/systems/characterRenderer';
import { FACE_NAMES, faceIndex } from '../src/systems/paperDoll';
import type { AppearancePart, WrestlerAppearance } from '../src/types';
import { partAtHeight } from '../src/ui/lookEditor';

const FIELD: Record<AppearancePart, keyof WrestlerAppearance> = {
  build: 'build',
  hair: 'hairStyle',
  hairColor: 'hairColor',
  headgear: 'headgear',
  facialHair: 'facialHair',
  face: 'face',
  skin: 'skinTone',
  gear: 'primaryColor',
  trim: 'secondaryColor',
  legs: 'legStyle',
  boots: 'bootColor',
};

describe('look editor', () => {
  it.each(Object.entries(FIELD) as [AppearancePart, keyof WrestlerAppearance][])(
    'rerolling %s changes only %s',
    (part, field) => {
      for (const { appearance } of ALL_WRESTLER_LIST) {
        const next = randomizeAppearancePart(appearance, part).appearance;
        const changed = (Object.keys(next) as (keyof WrestlerAppearance)[]).filter(
          (k) => next[k] !== appearance[k]
        );
        expect(changed).toEqual([field]);
      }
    }
  );

  it('randomizes the look without touching name, stats or build', () => {
    const before = structuredClone(ALL_WRESTLER_LIST[3]);
    const after = randomizeWrestlerLook(before.id)!;
    expect(after.appearance).not.toEqual(before.appearance);
    expect(after.appearance.build).toBe(before.appearance.build);
    expect({ ...after, appearance: 0, accentColor: 0 }).toEqual({ ...before, appearance: 0, accentColor: 0 });
  });

  it('lets any type of wrestler have any body', () => {
    for (const type of new Set(ALL_WRESTLER_LIST.map((w) => w.archetype))) {
      const builds = new Set(Array.from({ length: 400 }, (_, n) => generateDeterministicAppearance(n + 1, type).build));
      expect(builds.size, type).toBe(4);
    }
  });

  it('keeps a stable face for saves made before faces existed', () => {
    const old: WrestlerAppearance = { ...ALL_WRESTLER_LIST[0].appearance, eyeStyle: 'scarred' };
    delete old.face;
    expect(faceIndex(old)).toBe(6);
  });

  it('has twenty-four faces, each of which can be rolled', () => {
    expect(FACE_NAMES.length).toBe(24);
    expect(FACE_ODDS.length).toBe(FACE_NAMES.length);
    expect(faceIndex({ ...ALL_WRESTLER_LIST[0].appearance, face: 23 })).toBe(23);
  });

  it('maps taps from hair down to boots', () => {
    expect([0.03, 0.13, 0.2, 0.35, 0.5, 0.7, 0.95].map(partAtHeight)).toEqual([
      'hair', 'face', 'facialHair', 'skin', 'gear', 'legs', 'boots',
    ]);
  });
});
