import { whyNot } from '../../systems/moveRules';
import type { MoveSpec } from '../../data/moves';
import { circlePlan } from './circleOpponent';
import type { FacingIntent } from './facingRoute';
import type { BattleScene } from '../BattleScene';
import type { CombatUnit, MenuEntry } from './types';
import { knownMoves, moverOf, victimOf } from './unitRules';
import type { FacingRoute } from './facingRoute';
import { availableStamina } from './turnStamina';

/** Only promise an attack the normal rules can fund after the actual route cost.
 * Native placement still performs its own physical acceptance check after travel.
 */
export function circleFollowUps(
  u: CombatUnit,
  target: CombatUnit,
  route: FacingRoute,
  moves: readonly MoveSpec[],
  available = u.sta
): MoveSpec[] {
  const mover = { ...moverOf(u), sta: u.sta - route.stamina };
  const foe = { ...victimOf(target), stance: route.intent === 'rear' ? ('back' as const) : ('up' as const) };
  return moves.filter(
    (m) =>
      (route.intent === 'rear' ? m.group === 'behind' : m.group === 'strike' || m.group === 'grapple') &&
      m.rules.stamina <= available - route.stamina &&
      !whyNot(m, mover, foe, true)
  );
}

type CircleMenuBout = Pick<BattleScene, 'match' | 'hasRopes' | 'stage' | 'hold'>;
export function circleMenuOption(
  bout: CircleMenuBout,
  u: CombatUnit,
  target: CombatUnit,
  intent: FacingIntent,
  moves: readonly MoveSpec[],
  available = u.sta
): MenuEntry | undefined {
  if (
    bout.match?.format !== '1v1' ||
    bout.match.isSteelCage ||
    bout.hold ||
    !u.spatialContinuity ||
    !target.spatialContinuity ||
    !bout.stage?.ring ||
    !bout.hasRopes()
  )
    return;
  const route = circlePlan(u, target, intent, bout.stage.ring);
  if (!route || route.stamina > available || !circleFollowUps(u, target, route, moves, available).length) return;
  return {
    key: 'circle:' + intent,
    label: intent === 'front' ? 'Circle to front' : 'Circle behind',
    sub: route.stamina + ' stamina · keep turn',
    tone: 'hot',
  };
}

export function careerCircleOptions(bout: CircleMenuBout, u: CombatUnit, target: CombatUnit): MenuEntry[] {
  if (!u.turnStamina) return [];
  const options = ['front', 'rear'] as const;
  const moves = knownMoves(u);
  const available = availableStamina(u);
  return options.flatMap((intent) => circleMenuOption(bout, u, target, intent, moves, available) ?? []);
}

export function facingMoveOrder(moves: readonly MoveSpec[], legal: (move: MoveSpec) => boolean): MoveSpec[] {
  const rear = moves.filter((m) => m.group === 'behind' && legal(m));
  return [...rear, ...moves.filter((m) => !rear.includes(m))];
}
