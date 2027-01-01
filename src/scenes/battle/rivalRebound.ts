import type { MoveSpec } from '../../data/moves';
import { TURN_BREATHER, whyNot, type Mover, type Victim } from '../../systems/moveRules';
import { REBOUND, reboundBonus } from './reboundRules';
import type { CombatUnit } from './types';

type ReboundActor = Pick<CombatUnit, 'rivalRopeFollowUp' | 'ropeRebound' | 'hp' | 'stance' | 'ko' | 'held' | 'down'>;

/** The allowance belongs only to the intended next attack, not to a rival's
 * earlier branch for a cover, an escape, or any other terminal action. */
export function takeRivalRebound(actor: ReboundActor) {
  const id = actor.rivalRopeFollowUp;
  const allowance = id && reboundBonus(actor) ? actor.ropeRebound : undefined;
  actor.rivalRopeFollowUp = undefined;
  actor.ropeRebound = undefined;
  return { id, allowance };
}

/** Compare only the AI's chosen attack with a stronger running setup. Never use a
 * whole turn for a move it already can do, or for one still blocked after the run. */
export function runningFollowUp(
  known: readonly MoveSpec[],
  current: MoveSpec | null,
  me: Mover,
  foe: Victim,
  runStamina: number,
  turnRemaining?: number
): MoveSpec | undefined {
  if (me.sta < runStamina || (turnRemaining !== undefined && turnRemaining < runStamina) || foe.stance !== 'up')
    return undefined;
  const next = {
    ...me,
    sta: Math.min(me.maxSta, me.sta - runStamina + (turnRemaining === undefined ? TURN_BREATHER : 0)),
    momentum: me.momentum + REBOUND.momentum,
  };
  return known.reduce<MoveSpec | undefined>((best, move) => {
    if (
      move.group !== 'running' ||
      (turnRemaining !== undefined && move.rules.stamina > turnRemaining - runStamina) ||
      move.rules.power <= Math.max(current?.rules.power ?? 0, best?.rules.power ?? 0) ||
      move.rules.momentum <= me.momentum ||
      !whyNot(move, { ...next, momentum: me.momentum }, foe) ||
      whyNot(move, next, foe)
    )
      return best;
    return move;
  }, undefined);
}
