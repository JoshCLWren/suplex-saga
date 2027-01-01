import { afterEach, expect, test, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gymCareerProfile } from '../src/data/gymProfiles';
import { arenaArtFiles } from '../src/scenes/battle/arenaArt';
import { RING_ART } from '../src/scenes/three/ring3d';
import { gameState } from '../src/systems/gameState';
import { gymLadder } from '../src/systems/gymLadder';
import { countLimit } from '../src/systems/ringside';
import { roadChallenger } from '../src/systems/roadDebut';
import { makeGymCareer } from '../src/systems/state/firstGym';

const stats = { totalTurns: 4, totalMoves: 3, crowdHype: 15, remainingHpRatio: 0.8 };
afterEach(() => vi.restoreAllMocks());
test('road booking requires the gym crown, locks its actual ranked rival on retry, and pays only the ordinary purse', () => {
  gameState.data = makeGymCareer(gymCareerProfile('kojiro-sakamoto'), 'Debut');
  vi.spyOn(gameState, 'saveNow').mockResolvedValue();
  const ladder = () => gymLadder(gameState.data);
  const original = ladder().next!;
  expect(gameState.createRoadDebut(original.id, original.stable)).toBeNull();
  for (const rival of ladder().challengers) {
    const next = gameState.createMatchAgainstWrestler(rival.id, rival.stable, { forcedFormat: '1v1' })!;
    expect(next.roadDebut).toBeUndefined();
    gameState.applyMatchVictory(next, stats);
  }
  const champion = ladder().champion!;
  expect(gameState.createRoadDebut(champion.id, champion.stable)).toBeNull();
  const card = roadChallenger(gameState.data)!;
  expect(card.stable).not.toBe(champion.stable);
  const ranks = gameState.data.rivalStables.filter(
    (s) => ladder().challengers.some((r) => r.stable === s.id) && s.id !== champion.stable
  );
  expect(gameState.data.rivalStables.find((s) => s.id === card.stable)!.rankPoints).toBe(
    Math.max(...ranks.map((s) => s.rankPoints))
  );
  const gymMatch = gameState.createMatchAgainstWrestler(champion.id, champion.stable)!;
  const debut = gameState.createRoadDebut(card.id, card.stable)!;
  expect(debut).toMatchObject({
    roadDebut: true,
    format: '1v1',
    venueName: 'Smoky Indie Hall',
    bgKey: 'arena_indie',
    rivalStableId: card.stable,
    rewardCash: gymMatch.rewardCash,
    rewardXp: gymMatch.rewardXp,
  });
  expect(debut.isChampionship).toBeFalsy();
  expect(countLimit(debut)).toBe(20);
  expect(debut.rivals[0].id).toBe(card.id);
  gameState.applyMatchDefeat(debut);
  const saved = structuredClone(gameState.data);
  const another = saved.rivalStables.find((s) => s.id !== card.stable && s.id !== champion.stable)!;
  another.rankPoints += 10000;
  gameState.data = saved;
  expect(roadChallenger(gameState.data)?.stable).toBe(card.stable);
  gameState.data.wrestlers[card.id].criminalRecord!.inJail = true;
  expect(gameState.createRoadDebut(card.id, card.stable)).toBeNull();
  gameState.data.wrestlers[card.id].criminalRecord!.inJail = false;
  const retry = gameState.createRoadDebut(card.id, card.stable)!;
  const before = gameState.data.wins;
  const victory = gameState.applyMatchVictory(retry, stats);
  expect(gameState.data.wins).toBe(before + 1);
  expect(victory.gymChapterCompleted).toBeUndefined();
  expect(gameState.data.roadDebut).toEqual({ stable: card.stable, won: true });
  expect(gameState.createRoadDebut(card.id, card.stable)).toBeNull();
  expect(gameState.createMatchAgainstWrestler(champion.id, champion.stable)?.roadDebut).toBeUndefined();
});
test('explicit hall bookings replace one base, preserving mat projection and foreground textures', () => {
  const [base, front, posts] = arenaArtFiles({ roadDebut: true });
  expect(front).toEqual(RING_ART.front);
  expect(posts).toEqual(RING_ART.posts);
  expect(arenaArtFiles({})).toEqual(Object.values(RING_ART));
  const normal = readFileSync(RING_ART.base.file),
    hall = readFileSync(base.file);
  expect(hall.subarray(16, 24)).toEqual(normal.subarray(16, 24));
  expect(base.file).toContain(createHash('sha256').update(hall).digest('hex').slice(0, 8));
});
