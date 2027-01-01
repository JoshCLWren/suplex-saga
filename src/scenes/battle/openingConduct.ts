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

export type OpeningCheat = 'caught' | 'escaped';
const openingCheat = new WeakMap<object, OpeningCheat | 'settled'>();

export function rememberOpeningCheat(token: object, outcome: OpeningCheat): void {
  if (!openingCheat.has(token)) openingCheat.set(token, outcome);
}

export function settleOpeningCheat(
  token: object,
  gs: Pick<GameStateManager, 'recordCheatSuccess' | 'recordCheatCaughtDQ'>
): OpeningCheat | undefined {
  const outcome = openingCheat.get(token);
  if (!outcome || outcome === 'settled') return;
  openingCheat.set(token, 'settled');
  if (outcome === 'caught') gs.recordCheatCaughtDQ();
  else gs.recordCheatSuccess();
  return outcome;
}
