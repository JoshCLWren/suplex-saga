import type { MatchDef } from '../types';

/** What the referee's count goes up by for each turn taken while a man is out of the ring. */
export const COUNT_PER_TURN = 3;

type Rules = Pick<MatchDef, 'bgKey' | 'areaMatchType' | 'isSteelCage' | 'isGauntlet' | 'isHardcore'>;

/** The count a man outside has to beat. None where nobody is counting. It goes by the house. */
export function countLimit(match: Rules): number | null {
  if (match.isHardcore || match.bgKey === 'arena_warehouse') return null;
  return match.bgKey === 'arena_stadium' ? 10 : 20;
}

/** For now only one man against one man leaves the ring, and never out of a cage or a throw-out match. */
export function canLeaveTheRing(match: Rules, players: number, rivals: number): boolean {
  return !match.areaMatchType && !match.isSteelCage && !match.isGauntlet && players === 1 && rivals === 1;
}

/** The count after one more turn, and whether whoever is still outside has lost by it. */
export function nextCount(count: number, limit: number): { count: number; out: boolean } {
  const next = Math.min(limit, count + COUNT_PER_TURN);
  return { count: next, out: next >= limit };
}
