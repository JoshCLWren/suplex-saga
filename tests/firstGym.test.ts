import { describe, expect, it } from 'vitest';
import { FIRST_GYM_POOL, FIRST_GYM_ACTIVE, isGymBookableModel, ORIGINAL_GYM_IDS } from '../src/data/firstGym';
import { buildMatchAgainstWrestler, WRESTLER_TEMPLATES } from '../src/data/roster';
import { readFileSync } from 'node:fs';
import { makeGymCareer, restoreGymCareer } from '../src/systems/state/firstGym';

describe('the first playable gym', () => {
  it.each(FIRST_GYM_POOL.slice(0, 2))(
    'starts a real expanded source-quality fighter career with %s as player',
    (model, name) => {
      const hero = structuredClone(WRESTLER_TEMPLATES.rocco);
      hero.name = name;
      hero.appearance.model = model;
      const data = makeGymCareer(hero, 'Gym Test');
      expect(data.gym).toBe(true);
      expect(data.cast).toHaveLength(FIRST_GYM_POOL.length);
      expect(new Set(data.cast)).toEqual(new Set(FIRST_GYM_POOL.map(([id]) => id)));
      expect(data.hero?.appearance.model).toBe(model);
      expect(data.rosterIds).toEqual([hero.id]);
      expect(data.rivalStables).toHaveLength(FIRST_GYM_POOL.length - 1);
      expect(Object.keys(data.wrestlers)).toHaveLength(FIRST_GYM_POOL.length);
      expect(data.dojoScoutIds).toEqual([]);
      expect(data.jailedWrestlerIds).toEqual([]);
      expect(data.rivalStables.every((r) => r.memberIds.length === 1 && r.managerId === null)).toBe(true);
      expect(data.championships.singles.holderIds).toEqual([]);
      expect(restoreGymCareer(data)).toBe(true);
      expect(WRESTLER_TEMPLATES.rocco.appearance.model).toBe(model);
    }
  );

  it('retains existing source identities and enables the five verified opponents while slow Esteban stays deferred', () => {
    expect(FIRST_GYM_ACTIVE.map(([id]) => id)).toEqual([
      'kojiro-sakamoto',
      'tane-whakatau',
      'lazaro-echevarria',
      'donato-trevino',
      'darnell-broadus',
      'gareth-pembridge',
      'somsak-phumiphat',
      'kerem-ozturk',
      'preecha-rattanakul',
      'haoran-deng',
    ]);
    expect(FIRST_GYM_POOL.slice(6).every(([id]) => isGymBookableModel(id))).toBe(true);
    expect(FIRST_GYM_POOL.slice(0, 4).map(([id]) => id)).toEqual(ORIGINAL_GYM_IDS);
    expect(FIRST_GYM_POOL).toHaveLength(11);
    expect(isGymBookableModel('esteban-cienfuegos')).toBe(false);
    expect(isGymBookableModel('unknown-npc')).toBe(false);
  });

  it.each(FIRST_GYM_POOL.slice(0, 2))(
    'extends an old four-row save of %s without replacing its progress or identities',
    (model, name) => {
      const hero = structuredClone(WRESTLER_TEMPLATES.rocco);
      hero.name = name;
      hero.appearance.model = model;
      const data = makeGymCareer(hero, 'Existing career');
      data.cast = data.cast.slice(0, 4);
      data.rivalStables = data.rivalStables.slice(0, 3);
      const formerSlots = [hero.id, ...data.rivalStables.map((r) => r.memberIds[0])];
      data.wrestlers = Object.fromEntries(formerSlots.map((id) => [id, data.wrestlers[id]]));
      data.wins = 7;
      data.losses = 2;
      data.cash = 650;
      data.rivalStables[0].wins = 6;
      data.wrestlers[hero.id].level = 3;
      const old = structuredClone(data);
      expect(restoreGymCareer(data)).toBe(true);
      expect(data.cast.slice(0, 4)).toEqual(old.cast);
      expect(data.cast).toHaveLength(FIRST_GYM_POOL.length);
      expect(data.rivalStables.slice(0, 3)).toEqual(old.rivalStables);
      expect(formerSlots.map((id) => data.wrestlers[id])).toEqual(formerSlots.map((id) => old.wrestlers[id]));
      expect(data.hero).toEqual(old.hero);
      expect([data.wins, data.losses, data.cash]).toEqual([7, 2, 650]);
      expect(new Set(data.cast).size).toBe(data.cast.length);
      expect(data.rivalStables).toHaveLength(FIRST_GYM_POOL.length - 1);
      const expanded = structuredClone(data);
      expect(restoreGymCareer(data)).toBe(true);
      expect(data).toEqual(expanded);
    }
  );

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

it('does not simulate unrelated rival drama in the curated gym', () => {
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
  expect(data.recentNews[0]).toBe('Welcome to Chapter 1: The Gym. Defeat the next challenger to reach the champion.');
  data.wins++;
  expect(data.recentNews[0]).not.toMatch(/start your career/);
});

it('advertises the existing 3D first-gym flow while retaining player actions and hiding developer imports', () => {
  const page = readFileSync('index.html', 'utf8');
  const subtitle = page.match(/class="title-sub">([^<]*)/)?.[1] ?? '';
  expect(subtitle).toContain('3D pro wrestling');
  expect(subtitle).toContain('singles bouts');
  expect(subtitle).not.toMatch(/16-Bit|Heavy Bag|Squat Rack|Tag|Trios/);
  expect(page).toContain('id="btn-start-new"');
  expect(page).toContain('id="btn-continue"');
  expect(page).toMatch(/<div id="game-import-tools" hidden[^>]*>\s*<button id="import-game-move"/);
  expect(readFileSync('tools/move-editor/file-editor.html', 'utf8')).toContain('Open JSON');
  expect(page.match(/id="title-controls-hint"[^>]*>([^<]*)/)?.[1]).toContain('Book a singles match');
});
