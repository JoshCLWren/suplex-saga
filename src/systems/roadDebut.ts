import type { SaveData } from '../types';
import { gymLadder } from './gymLadder';

/** The highest-ranked gym rival other than the former champion earns the road date.
 * Once accepted the card stays put; the old gym championship rematch remains a separate booking. */
export function roadChallenger(data: SaveData) {
  if (!data.gym || data.roadDebut?.won) return;
  const ladder = gymLadder(data);
  if (!ladder.complete) return;
  const pool = ladder.challengers.filter((r) => r.id !== ladder.champion?.id);
  if (data.roadDebut) return pool.find((r) => r.stable === data.roadDebut!.stable);
  const ranks = new Map(data.rivalStables.map((stable) => [stable.id, stable.rankPoints]));
  return pool.sort(
    (a, b) => (ranks.get(b.stable) ?? 0) - (ranks.get(a.stable) ?? 0) || a.model.localeCompare(b.model)
  )[0];
}
