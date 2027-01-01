import { HANDSHAKE_FACE } from '../../systems/state/postMatch';
import type { GameStateManager } from '../../systems/gameState';

// The scene token changes on every booking and shutdown. Nothing is saved until a match settles.
const openingRespect = new WeakMap<object, 'played' | 'settled'>();

export function rememberOpeningRespect(token: object): void {
  if (!openingRespect.has(token)) openingRespect.set(token, 'played');
}

export function takeOpeningRespect(token: object): boolean {
  if (openingRespect.get(token) !== 'played') return false;
  openingRespect.set(token, 'settled');
  return true;
}

/** Credit the existing handshake policy only after match accounting, and report the actual capped gain. */
export function awardOpeningRespect(gs: Pick<GameStateManager, 'getMoralityInfo' | 'adjustMorality'>): number {
  const before = gs.getMoralityInfo().face;
  gs.adjustMorality(HANDSHAKE_FACE);
  return gs.getMoralityInfo().face - before;
}
