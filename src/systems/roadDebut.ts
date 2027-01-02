import type { SaveData } from '../types';
import { gymLadder } from './gymLadder';

export const HALL_CARD_LENGTH = 3;

/** A short card, not a new championship. Select distinct contenders from the
 * existing standings and freeze the whole card when the first booking is accepted. */
export function roadCard(data: SaveData) {
  const ladder = gymLadder(data);
  if (!data.gym || !ladder.complete) return;
  const pool = ladder.challengers.filter((r) => r.id !== ladder.champion?.id);
  const ranks = new Map(data.rivalStables.map((stable) => [stable.id, stable.rankPoints]));
  pool.sort((a, b) => (ranks.get(b.stable) ?? 0) - (ranks.get(a.stable) ?? 0) || a.model.localeCompare(b.model));
  const debut = data.roadDebut;
  // A save from the original release already has its first rival/earned result.
  const ids =
    debut?.card ??
    [...new Set([...(debut ? [debut.stable] : []), ...pool.map((r) => r.stable)])].slice(0, HALL_CARD_LENGTH);
  const fixtures = ids
    .map((id) => pool.find((r) => r.stable === id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));
  const won = new Set(debut?.completed ?? (debut?.won ? [debut.stable] : []));
  return {
    fixtures,
    wins: fixtures.filter((r) => won.has(r.stable)).length,
    next: fixtures.find((r) => !won.has(r.stable)),
    completed: [...won],
  };
}

export function roadChallenger(data: SaveData) {
  return roadCard(data)?.next;
}

export function lockRoadCard(data: SaveData) {
  const card = roadCard(data);
  if (!card?.next) return;
  data.roadDebut = {
    stable: data.roadDebut?.stable ?? card.fixtures[0].stable,
    won: data.roadDebut?.won ?? false,
    card: card.fixtures.map((r) => r.stable),
    completed: card.completed,
  };
}

export function winRoadBooking(data: SaveData, stable: string | undefined): boolean {
  if (!stable || roadChallenger(data)?.stable !== stable) return false;
  lockRoadCard(data);
  const debut = data.roadDebut!;
  debut.completed!.push(stable);
  if (debut.stable === stable) debut.won = true;
  return true;
}
