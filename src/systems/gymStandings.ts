import { isGymBookableModel } from '../data/firstGym';
import { WRESTLER_TEMPLATES } from '../data/roster';
import type { RankingEntry } from './state/defaults';

export interface GymStanding {
  id: string;
  name: string;
  isPlayer: boolean;
  points: number;
  wins: number;
  losses: number;
  place: number;
  tied: boolean;
}

/** The same persisted points/records as legacy rankings, filtered to this singles gym.
 * A recovering but otherwise bookable fighter remains ranked; deferred models never are. */
export function gymStandings(rankings: readonly RankingEntry[]): GymStanding[] {
  const active = rankings.flatMap(({ id, isPlayer, rankPoints, wins, losses, memberIds }) => {
    const fighter = WRESTLER_TEMPLATES[memberIds[0]];
    if (!fighter || memberIds.length !== 1 || !isGymBookableModel(fighter.appearance.model)) return [];
    return [{ id, name: fighter.name, isPlayer, points: rankPoints, wins, losses }];
  });
  active.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  let place = 0;
  return active.map((row, index) => {
    if (index === 0 || row.points !== active[index - 1].points) place = index + 1;
    const tied = row.points === active[index - 1]?.points || row.points === active[index + 1]?.points;
    return { ...row, place, tied };
  });
}
