import { afterEach, expect, test, vi } from 'vitest';
import { FIRST_GYM_ACTIVE, isGymBookableModel } from '../src/data/firstGym';
import { gymCareerProfile } from '../src/data/gymProfiles';
import { WRESTLER_TEMPLATES } from '../src/data/roster';
import { gameState } from '../src/systems/gameState';
import { gymLadder } from '../src/systems/gymLadder';
import { makeGymCareer, restoreGymCareer } from '../src/systems/state/firstGym';
import { simulateGymRound } from '../src/systems/world/gymRivals';
import type { SaveData } from '../src/types';

afterEach(() => vi.restoreAllMocks());
const start = () => makeGymCareer(gymCareerProfile('kojiro-sakamoto'), 'Gym');
const active = (d: SaveData) =>
  d.rivalStables.filter((r) => isGymBookableModel(WRESTLER_TEMPLATES[r.memberIds[0]].appearance.model));
const totals = (d: SaveData) => active(d).reduce((result, r) => [result[0] + r.wins, result[1] + r.losses], [0, 0]);

test('deterministic preseason produces coherent varied real records, not player wins or ladder unlocks', () => {
  const d = start();
  const rivals = active(d);
  const count = FIRST_GYM_ACTIVE.length - 1;
  expect(rivals.length).toBe(count);
  expect(rivals.every((r) => r.wins + r.losses === count - 1)).toBe(true);
  expect(totals(d)).toEqual([(count * (count - 1)) / 2, (count * (count - 1)) / 2]);
  expect(d.totalWorldMatches).toBe(totals(d)[0]);
  expect(new Set(rivals.map((r) => r.rankPoints)).size).toBeGreaterThan(1);
  expect(new Set(rivals.map((r) => r.wins)).size).toBeGreaterThan(1);
  for (const rival of rivals)
    expect(d.wrestlers[rival.memberIds[0]]).toMatchObject({ wins: rival.wins, losses: rival.losses, level: 1 });
  expect([d.wins, d.losses, d.wrestlers[d.rosterIds[0]].wins, d.wrestlers[d.rosterIds[0]].losses]).toEqual([
    0, 0, 0, 0,
  ]);
  expect(gymLadder(d).challengers.every((c) => !c.beaten)).toBe(true);
  expect(gymLadder(d).next).toEqual(gymLadder(start()).next);
  expect(active(start())).toEqual(rivals);
  const saved = structuredClone(d);
  expect(restoreGymCareer(saved)).toBe(true);
  expect(saved).toEqual(d);
});

test('actual victory and defeat advance one deterministic active rival round without changing the next challenger for NPC losses', () => {
  const d = (gameState.data = start());
  vi.spyOn(gameState, 'saveNow').mockResolvedValue();
  let now = 200;
  vi.spyOn(Date, 'now').mockImplementation(() => ++now);
  const initial = gymLadder(d);
  const first = initial.next!;
  const before = structuredClone(d.rivalStables);
  const total = totals(d);
  const match = gameState.createMatchAgainstWrestler(first.id, first.stable, { forcedFormat: '1v1' })!;
  expect(d.rivalStables).toEqual(before); // booking itself changes nothing
  expect(match).not.toBeNull();
  gameState.applyMatchDefeat(match);
  expect(gymLadder(d).next).toEqual(first);
  expect(d.gymRecentRivalResults?.length).toBe(4);
  expect(totals(d)).toEqual([total[0] + 5, total[1] + 4]);
  expect(d.gymSimulatedAfterMatchIds).toEqual([match.id]);
  const afterLoss = structuredClone(d);
  expect(simulateGymRound(d, match)).toEqual([]);
  expect(d).toEqual(afterLoss);
  const resumed = structuredClone(d);
  expect(restoreGymCareer(resumed)).toBe(true);
  expect(simulateGymRound(resumed, match)).toEqual([]);
  expect(resumed).toEqual(afterLoss);
  const rematch = gameState.createMatchAgainstWrestler(first.id, first.stable, { forcedFormat: '1v1' })!;
  const preWin = structuredClone(d.rivalStables.find((r) => r.id === first.stable)!);
  gameState.applyMatchVictory(rematch, { totalTurns: 3, totalMoves: 2, crowdHype: 10, remainingHpRatio: 0.8 });
  expect(d.gymDefeatedStableIds).toEqual([first.stable]);
  expect(gymLadder(d).next?.id).toBe(initial.challengers[1].id);
  expect(d.rivalStables.find((r) => r.id === first.stable)).toMatchObject({
    wins: preWin.wins,
    losses: preWin.losses + 1,
  });
  expect(d.gymSimulatedAfterMatchIds).toEqual([match.id, rematch.id]);
  expect([d.wins, d.losses]).toEqual([1, 1]);
});

test('old gym saves preserve only real pre-simulation head-to-head progress and are not reseeded', () => {
  const d = start();
  const first = gymLadder(d).next!;
  for (const r of d.rivalStables) {
    r.wins = 0;
    r.losses = 0;
    r.rankPoints = 950;
    Object.assign(d.wrestlers[r.memberIds[0]], { wins: 0, losses: 0 });
  }
  const s = d.rivalStables.find((r) => r.id === first.stable)!;
  s.losses = 1;
  d.wrestlers[s.memberIds[0]].losses = 1;
  delete d.gymDefeatedStableIds;
  delete d.gymSimulatedAfterMatchIds;
  d.totalWorldMatches = 1;
  d.wins = 1;
  expect(restoreGymCareer(d)).toBe(true);
  expect(d.gymDefeatedStableIds).toEqual([first.stable]);
  expect(gymLadder(d).next?.id).not.toBe(first.id);
  expect(totals(d)).toEqual([0, 1]);
  const saved = structuredClone(d);
  expect(restoreGymCareer(d)).toBe(true);
  expect(d).toEqual(saved);
});

test('a round excludes injured-in-hospital, candidate, just-played rival and player, and is deterministic across a saved copy', () => {
  const d = (gameState.data = start());
  const foe = gymLadder(d).next!;
  const other = active(d).find((r) => r.id !== foe.stable)!;
  d.wrestlers[other.memberIds[0]].hospitalMatches = 2;
  const match = gameState.createMatchAgainstWrestler(foe.id, foe.stable, { forcedFormat: '1v1' })!;
  const copy = structuredClone(d);
  const before = structuredClone(d.rivalStables);
  const hero = structuredClone(d.wrestlers[d.rosterIds[0]]);
  const results = simulateGymRound(d, match);
  expect(results.length).toBe(3);
  expect(simulateGymRound(copy, match)).toEqual(results);
  expect(copy).toEqual(d);
  for (const id of [foe.stable, other.id])
    expect(d.rivalStables.find((r) => r.id === id)).toEqual(before.find((r) => r.id === id));
  expect(d.wrestlers[d.rosterIds[0]]).toEqual(hero);
  expect(d.gymDefeatedStableIds).toEqual([]);
  expect(d.gymRecentRivalResults).toEqual(results);
  expect(d.rivalStables.find((r) => r.name === 'Esteban Cienfuegos')).toEqual(
    before.find((r) => r.name === 'Esteban Cienfuegos')
  );
});
