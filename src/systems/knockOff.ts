// The counter to a man on the turnbuckle: Shove Him Off. He lands on the mat and loses his next turn.
// Both sides use the same rule.
import type { MoveSpec } from '../data/moves';
import type { Stance } from '../data/moves/format';

export interface Faller {
  stance: Stance;
  knockedOff?: boolean;
}

export const isKnockOff = (move: Pick<MoveSpec, 'id'>) => move.id === 'shove_him_off';

/** Called when a move lands. True if it knocked him off the top. */
export function knockOff(move: Pick<MoveSpec, 'id'>, target: Faller, wasUpTop: boolean): boolean {
  if (!wasUpTop || !isKnockOff(move)) return false;
  target.knockedOff = true;
  return true;
}

/** Asked at the start of his turn: does the fall cost him this one? Once, then forgotten. */
export function fallCostsTurn(u: Faller): boolean {
  const fell = Boolean(u.knockedOff) && (u.stance === 'down' || u.stance === 'back');
  u.knockedOff = false;
  return fell;
}
