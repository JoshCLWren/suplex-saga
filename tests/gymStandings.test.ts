import { gymLadder } from '../src/systems/gymLadder';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { FIRST_GYM_ACTIVE, FIRST_GYM_STARTERS } from '../src/data/firstGym';
import { WRESTLER_TEMPLATES } from '../src/data/roster';
import { gameState } from '../src/systems/gameState';
import { gymStandings } from '../src/systems/gymStandings';
import { makeGymCareer, restoreGymCareer } from '../src/systems/state/firstGym';
import { renderGymStandings } from '../src/ui/screens/gymStandings';
import type { SaveData } from '../src/types';

beforeEach(() => {
  const hero = structuredClone(WRESTLER_TEMPLATES.rocco);
  [hero.appearance.model, hero.name] = FIRST_GYM_STARTERS[0];
  gameState.data = makeGymCareer(hero, 'My Gym Team');
  vi.spyOn(gameState, 'saveNow').mockResolvedValue();
  vi.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function stableFor(model: string) {
  const stable = gameState.data.rivalStables.find((s) => WRESTLER_TEMPLATES[s.memberIds[0]].appearance.model === model);
  if (!stable) throw Error('missing actual gym stable: ' + model);
  return stable;
}
function book() {
  const s = stableFor(gymLadder(gameState.data).next!.model);
  const match = gameState.createMatchAgainstWrestler(s.memberIds[0], s.id, { forcedFormat: '1v1' });
  if (!match) throw Error('ordinary gym booking rejected');
  return match;
}
function table() {
  return gymStandings(gameState.getRankings());
}

test('initial gym standings use real names, points and record; all identical points are honestly tied', () => {
  const raw = gameState.getRankings();
  const before = structuredClone(raw);
  const rows = gymStandings(raw);
  expect(rows).toHaveLength(FIRST_GYM_ACTIVE.length);
  expect(rows.map(({ name }) => name).sort()).toEqual(FIRST_GYM_ACTIVE.map(([, name]) => name).sort());
  expect(rows.every((r) => r.place === 1 && r.tied && r.points === 950 && r.wins === 0 && r.losses === 0)).toBe(true);
  expect(rows.find((r) => r.isPlayer)?.name).toBe('Kojiro Sakamoto');
  expect(rows).not.toContainEqual(expect.objectContaining({ name: 'My Gym Team' }));
  expect(raw).toEqual(before);
  expect(gameState.saveNow).not.toHaveBeenCalled();
});

test('deferred model and NPC reservations cannot distort the active table, even with higher persisted points', () => {
  const deferred = stableFor('esteban-cienfuegos');
  deferred.rankPoints = 5000;
  expect(gameState.getRankings()[0].id).toBe(deferred.id); // legacy rankings intentionally unchanged
  expect(table().some((r) => r.id === deferred.id)).toBe(false);
  expect(table().find((r) => r.isPlayer)?.place).toBe(1);
  const active = stableFor('tane-whakatau');
  const model = WRESTLER_TEMPLATES[active.memberIds[0]].appearance;
  const prior = model.model;
  try {
    model.model = 'vivienne-laurent';
    active.rankPoints = 6000;
    expect(table().some((r) => r.id === active.id)).toBe(false);
    expect(table()).toHaveLength(FIRST_GYM_ACTIVE.length - 1);
    expect(gameState.getRankings()[0].id).toBe(active.id);
  } finally {
    model.model = prior;
  }
});

test('actual settled win and losses update rank, points, ties and records; older save reload preserves all', () => {
  const first = gymLadder(gameState.data).next!.stable;
  const match = book();
  gameState.applyMatchVictory(match, { totalTurns: 3, totalMoves: 2, crowdHype: 10, remainingHpRatio: 0.8 });
  const win = table();
  expect(win[0]).toMatchObject({ isPlayer: true, place: 1, tied: false, points: 1015, wins: 1, losses: 0 });
  expect(win.find((r) => r.id === first)).toMatchObject({
    place: FIRST_GYM_ACTIVE.length,
    tied: false,
    points: 910,
    wins: 0,
    losses: 1,
  });
  expect(win.filter((r) => !r.isPlayer && r.id !== first).every((r) => r.place === 2 && r.tied)).toBe(true);
  const second = gymLadder(gameState.data).next!.stable;
  gameState.applyMatchDefeat(book());
  gameState.applyMatchDefeat(book());
  const lost = table();
  expect(lost[0]).toMatchObject({ id: second, place: 1, tied: false, points: 1040, wins: 2, losses: 0 });
  expect(lost.find((r) => r.isPlayer)).toMatchObject({
    place: FIRST_GYM_ACTIVE.length - 1,
    tied: false,
    points: 925,
    wins: 1,
    losses: 2,
  });
  const saved: SaveData = JSON.parse(JSON.stringify(gameState.data));
  expect(restoreGymCareer(saved)).toBe(true);
  gameState.data = saved;
  expect(table()).toEqual(lost);
});

test('a tied leading group has rank one each and the next group skips those places', () => {
  stableFor('tane-whakatau').rankPoints = 1000;
  stableFor('lazaro-echevarria').rankPoints = 1000;
  const rows = table();
  expect(rows.slice(0, 2).map((r) => [r.place, r.tied])).toEqual([
    [1, true],
    [1, true],
  ]);
  expect(rows[2]).toMatchObject({ place: 3, tied: true });
});

test('actual disclosure is collapsed by default, renders truthful tie summary and current rows, reads state only', () => {
  class Node {
    children: Node[] = [];
    textContent = '';
    className = '';
    dataset: Record<string, string> = {};
    open = false;
    constructor(readonly tag: string) {}
    append(...nodes: Node[]) {
      this.children.push(...nodes);
    }
    replaceChildren(...nodes: Node[]) {
      this.children = nodes;
    }
    setAttribute() {}
  }
  vi.stubGlobal('document', { createElement: (tag: string) => new Node(tag) });
  const host = new Node('section');
  Reflect.apply(renderGymStandings, undefined, [host]);
  const details = host.children[0];
  expect(details.tag).toBe('details');
  expect(details.open).toBe(false);
  expect(details.children[0].textContent).toBe('Gym standings · Tied #1 · 950 pts');
  const body = details.children[1].children[1];
  expect(body.children).toHaveLength(FIRST_GYM_ACTIVE.length);
  expect(body.children.find((n) => n.className === 'gym-standing-player')?.children.map((n) => n.textContent)).toEqual([
    'T-1',
    'Kojiro Sakamoto (You)',
    '0–0',
    '950',
  ]);
  expect(gameState.saveNow).not.toHaveBeenCalled();
});
