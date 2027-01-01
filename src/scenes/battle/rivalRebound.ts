import type { MoveSpec } from '../../data/moves';
import { TURN_BREATHER, whyNot, type Mover, type Victim } from '../../systems/moveRules';
import { REBOUND } from './reboundRules';

/** Compare only the AI's chosen attack with a stronger running setup. Never use a
 * whole turn for a move it already can do, or for one still blocked after the run. */
export function runningFollowUp(
  known: readonly MoveSpec[],
  current: MoveSpec | null,
  me: Mover,
  foe: Victim,
  runStamina: number
): MoveSpec | undefined {
  if (me.sta < runStamina || foe.stance !== 'up') return undefined;
  const next = {
    ...me,
    sta: Math.min(me.maxSta, me.sta - runStamina + TURN_BREATHER),
    momentum: me.momentum + REBOUND.momentum,
  };
  return known.reduce<MoveSpec | undefined>((best, move) => {
    if (
      move.group !== 'running' ||
      move.rules.power <= Math.max(current?.rules.power ?? 0, best?.rules.power ?? 0) ||
      move.rules.momentum <= me.momentum ||
      !whyNot(move, { ...next, momentum: me.momentum }, foe) ||
      whyNot(move, next, foe)
    )
      return best;
    return move;
  }, undefined);
}
