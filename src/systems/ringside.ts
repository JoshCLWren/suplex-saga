import type { MatchDef } from '../types';

/** What the referee's count goes up by for each turn taken while a man is out of the ring. */
export const COUNT_PER_TURN = 3;

type Rules = Pick<MatchDef, 'bgKey' | 'areaMatchType' | 'isSteelCage' | 'isGauntlet' | 'isHardcore' | 'isRoyal'>;

/** The count a man outside has to beat. None where nobody is counting. It goes by the house. */
export function countLimit(match: Rules): number | null {
  if (match.isHardcore || match.bgKey === 'arena_warehouse') return null;
  return match.bgKey === 'arena_stadium' ? 10 : 20;
}

/**
 * The legal man of each side may leave the ring, tag partners waiting on the apron or not. Never out of a cage
 * or a throw-out match, and not where more than one man a side is fighting.
 */
export function canLeaveTheRing(match: Rules, players: number, rivals: number): boolean {
  if (match.areaMatchType || match.isSteelCage || match.isGauntlet || match.isRoyal) return false;
  return players === 1 && rivals === 1;
}

/** The count after one more turn, and whether whoever is still outside has lost by it. */
export function nextCount(count: number, limit: number): { count: number; out: boolean } {
  const next = Math.min(limit, count + COUNT_PER_TURN);
  return { count: next, out: next >= limit };
}
