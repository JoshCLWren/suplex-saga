// A rookie is not sent against his worst style matchup: until a few wins, quick fights pass those teams over.
import { getStyleEffectiveness } from '../data/styles';
import type { WrestlingStyle } from '../types';

export const EARLY = { wins: 3 };

/** He shrugs off or resists everything you have, or his best style hits yours for double or more. */
export function counters(mine: WrestlingStyle[], theirs: WrestlingStyle[]): boolean {
  return getStyleEffectiveness(mine, theirs).multiplier < 1 || getStyleEffectiveness(theirs, mine).multiplier >= 2;
}

/** The teams a quick fight may draw from. If every team counters you, all of them stay: a fight beats none. */
export function quickFightTeams<T>(
  teams: T[],
  wins: number,
  mine: WrestlingStyle[],
  lead: (team: T) => WrestlingStyle[]
): T[] {
  if (wins >= EARLY.wins) return teams;
  const fair = teams.filter((team) => !counters(mine, lead(team)));
  return fair.length ? fair : teams;
}
