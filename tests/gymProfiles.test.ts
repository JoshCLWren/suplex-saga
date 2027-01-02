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

it('new and legacy saved careers restore canonical identity/style without overwriting progression or appearance', () => {
  const profile = gymCareerProfile('haoran-deng');
  const altered = {
    ...structuredClone(profile),
    name: 'Old editable title',
    archetype: 'All-Rounder' as const,
    styles: ['Jobber' as const],
  };
  altered.appearance.primaryColor = '#112233';
  const save = makeGymCareer(altered, 'Gym');
  expect(save.hero).toMatchObject({ name: profile.name, archetype: profile.archetype, styles: profile.styles });
  expect(save.hero?.appearance.primaryColor).toBe('#112233');
  const wrestler = save.wrestlers[profile.id];
  wrestler.xp += 42;
  wrestler.maxSta += 7;
  save.wins = 5;
  save.cash += 99;
  const progress = structuredClone(save.wrestlers);
  save.hero!.name = 'Legacy wrong name';
  save.hero!.archetype = 'All-Rounder';
  save.hero!.styles = ['Jobber'];
  const beforeCash = save.cash;
  expect(restoreGymCareer(save)).toBe(true);
  expect(save.hero).toMatchObject({ name: profile.name, archetype: profile.archetype, styles: profile.styles });
  expect(save.hero?.appearance.primaryColor).toBe('#112233');
  expect(save.wrestlers).toEqual(progress);
  expect(save.cash).toBe(beforeCash);
  expect(save.wins).toBe(5);
  expect(WRESTLER_TEMPLATES[profile.id].styles).toEqual(profile.styles);
});
