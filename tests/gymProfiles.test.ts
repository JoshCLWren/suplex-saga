import { expect, it } from 'vitest';
import { FIRST_GYM_ACTIVE, FIRST_GYM_POOL } from '../src/data/firstGym';
import { gymCareerProfile } from '../src/data/gymProfiles';
import { WRESTLER_TEMPLATES } from '../src/data/roster';
import { getMatchups } from '../src/data/styles';
import { makeGymCareer, restoreGymCareer } from '../src/systems/state/firstGym';

it.each(FIRST_GYM_ACTIVE)('starts and restores a fixed career as %s', (model, name) => {
  const profile = gymCareerProfile(model);
  expect(profile.name).toBe(name);
  expect(profile.appearance.model).toBe(model);
  expect(profile.bio.length).toBeGreaterThan(0);
  expect(profile.styles.length).toBeGreaterThan(0);
  expect(getMatchups(profile.styles).strong.length + getMatchups(profile.styles).weak.length).toBeGreaterThan(0);
  const save = makeGymCareer(profile, name);
  expect(save.hero).toEqual(profile);
  expect(save.wrestlers[profile.id]).toMatchObject({
    maxHp: profile.baseStats.maxHp,
    maxSta: profile.baseStats.maxSta,
    strike: profile.baseStats.strike,
    grapple: profile.baseStats.grapple,
    def: profile.baseStats.def,
    spd: profile.baseStats.spd,
  });
  expect(save.cast[0]).toBe(model);
  expect(new Set(save.cast)).toEqual(new Set(FIRST_GYM_POOL.map(([id]) => id)));
  for (const stable of save.rivalStables) {
    const rival = WRESTLER_TEMPLATES[stable.memberIds[0]];
    if (!FIRST_GYM_ACTIVE.some(([id]) => id === rival.appearance.model)) continue;
    const canonical = gymCareerProfile(rival.appearance.model!);
    expect(rival.styles).toEqual(canonical.styles);
    expect(rival.baseStats).toEqual(canonical.baseStats);
  }
  expect(restoreGymCareer(structuredClone(save))).toBe(true);
  expect(WRESTLER_TEMPLATES[profile.id].styles).toEqual(profile.styles);
  expect(gymCareerProfile(model)).toEqual(profile);
});

it('always uses the original Kojiro roster style and does not reroll or alias the profile', () => {
  const a = gymCareerProfile('kojiro-sakamoto');
  expect(a.styles).toEqual(['Strong Style', 'Showman']);
  expect(a.baseStats).toEqual({ maxHp: 135, maxSta: 85, strike: 22, grapple: 25, def: 12, spd: 16 });
  a.baseStats.strike = 1;
  a.styles.length = 0;
  expect(gymCareerProfile('kojiro-sakamoto').baseStats.strike).toBe(22);
  expect(gymCareerProfile('kojiro-sakamoto').styles).toEqual(['Strong Style', 'Showman']);
  expect(() => gymCareerProfile('esteban-cienfuegos')).toThrow('active');
});
