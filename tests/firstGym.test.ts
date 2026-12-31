import { describe, expect, it } from 'vitest';
import { FIRST_GYM_POOL, FIRST_GYM_ACTIVE, isGymBookableModel } from '../src/data/firstGym';
import { buildMatchAgainstWrestler, WRESTLER_TEMPLATES } from '../src/data/roster';
import { readFileSync } from 'node:fs';
import { makeGymCareer, restoreGymCareer } from '../src/systems/state/firstGym';

describe('the first playable gym', () => {
  it.each(FIRST_GYM_POOL.slice(0, 2))('starts a real four-fighter career with %s as player', (model, name) => {
    const hero = structuredClone(WRESTLER_TEMPLATES.rocco);
    hero.name = name;
    hero.appearance.model = model;
    const data = makeGymCareer(hero, 'Gym Test');
    expect(data.gym).toBe(true);
    expect(data.cast).toHaveLength(4);
    expect(new Set(data.cast)).toEqual(new Set(FIRST_GYM_POOL.map(([id]) => id)));
    expect(data.hero?.appearance.model).toBe(model);
    expect(data.rosterIds).toEqual([hero.id]);
    expect(data.rivalStables).toHaveLength(3);
    expect(Object.keys(data.wrestlers)).toHaveLength(4);
    expect(data.dojoScoutIds).toEqual([]);
    expect(data.jailedWrestlerIds).toEqual([]);
    expect(data.rivalStables.every((r) => r.memberIds.length === 1 && r.managerId === null)).toBe(true);
    expect(data.championships.singles.holderIds).toEqual([]);
    expect(restoreGymCareer(data)).toBe(true);
    expect(WRESTLER_TEMPLATES.rocco.appearance.model).toBe(model);
  });

  it('retains all four source identities but holds slow Esteban from the initial active bookings', () => {
    expect(FIRST_GYM_ACTIVE.map(([id]) => id)).toEqual(['kojiro-sakamoto', 'tane-whakatau', 'lazaro-echevarria']);
    expect(FIRST_GYM_POOL).toHaveLength(4);
    expect(isGymBookableModel('esteban-cienfuegos')).toBe(false);
    expect(isGymBookableModel('unknown-npc')).toBe(false);
  });

  it('does not accept an old or duplicate-model cast as a gym career', () => {
    const hero = structuredClone(WRESTLER_TEMPLATES.rocco);
    hero.appearance.model = FIRST_GYM_POOL[0][0];
    const data = makeGymCareer(hero, 'Gym Test');
    expect(restoreGymCareer({ ...data, gym: false })).toBe(false);
    expect(restoreGymCareer({ ...data, cast: [data.cast[0], data.cast[0], ...data.cast.slice(2)] })).toBe(false);
  });
});

import { simulateOverworldRivalClash } from '../src/systems/state/league';
import { vi } from 'vitest';

it('does not simulate unrelated rival drama in the four-fighter gym', () => {
  const hero = structuredClone(WRESTLER_TEMPLATES.rocco);
  hero.appearance.model = FIRST_GYM_POOL[0][0];
  const data = makeGymCareer(hero, 'Gym Test');
  const before = structuredClone(data);
  const pushNews = vi.fn();
  const saveNow = vi.fn();
  const world = { data, pushNews, saveNow, bookTitleShot: vi.fn(), getRankings: vi.fn() };
  // A match result calls this repeatedly; even after several wins/defeats the curated pool stays put.
  for (let i = 0; i < 20; i++) expect(simulateOverworldRivalClash(world)).toBe('');
  expect(data).toEqual(before);
  expect(pushNews).not.toHaveBeenCalled();
  expect(saveNow).not.toHaveBeenCalled();
});

it('uses accurate reusable gym guidance and does not repeat the opponent as his own stable name', () => {
  const hero = structuredClone(WRESTLER_TEMPLATES.rocco);
  hero.appearance.model = FIRST_GYM_POOL[0][0];
  hero.name = FIRST_GYM_POOL[0][1];
  const data = makeGymCareer(hero, 'Gym Test');
  const stable = data.rivalStables[0];
  const rival = WRESTLER_TEMPLATES[stable.memberIds[0]];
  const build = (name: string) =>
    buildMatchAgainstWrestler(rival.id, { ...stable, name }, 1, 1, { forcedFormat: '1v1' });
  expect(build(stable.name)?.name).toBe('vs ' + rival.name);
  expect(build('Gym Crew')?.name).toBe('vs ' + rival.name + ' (Gym Crew)');
  expect(data.recentNews[0]).toBe('Welcome to the gym. Choose an available opponent to book a singles match.');
  data.wins++;
  expect(data.recentNews[0]).not.toMatch(/start your career/);
});

it('advertises the existing 3D first-gym flow while retaining all title actions', () => {
  const page = readFileSync('index.html', 'utf8');
  const subtitle = page.match(/class="title-sub">([^<]*)/)?.[1] ?? '';
  expect(subtitle).toContain('3D pro wrestling');
  expect(subtitle).toContain('singles bouts');
  expect(subtitle).not.toMatch(/16-Bit|Heavy Bag|Squat Rack|Tag|Trios/);
  expect(page).toContain('id="btn-start-new"');
  expect(page).toContain('id="btn-continue"');
  expect(page).toContain('id="import-game-move"');
  expect(page.match(/id="title-controls-hint"[^>]*>([^<]*)/)?.[1]).toContain('Book a singles match');
});
