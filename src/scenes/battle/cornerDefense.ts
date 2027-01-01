// A grounded wrestler can move away from a perched opponent and use the
// existing brace/guard damage reduction. No unfinished knock-off move is offered.
import type { CombatUnit } from './types';
import type { RingGeometry } from '../stage/types';
import type { BasicTurnsBout } from './basicTurns';
import { availableStamina, debitStamina } from './turnStamina';
import { stagePixelsPerMetre } from '../three/modelScale';
import { REBOUND } from './reboundRules';
import { setIdleExpression } from './posing';
import { walk } from './timing';

export interface CornerDefensePlan {
  inward: 1 | -1;
  start: number;
  end: number;
  depth: number;
  stamina: number;
}

export function cornerDefenseRoute(
  x: number,
  y: number,
  targetX: number,
  sta: number,
  metre: number,
  ring: RingGeometry
): CornerDefensePlan | undefined {
  const depth = ring.nativeDepth;
  const span = ring.interiorAt?.(y);
  if (!depth || !span || !(metre > 0) || x < span[0] || x > span[1]) return;
  // Retreat toward the opposite side and stop at the established safe rope-run return point.
  const inward = targetX > (span[0] + span[1]) / 2 ? 1 : -1;
  const rope = inward === 1 ? span[0] : span[1];
  const start = ((x - rope) * inward) / metre;
  const safe = REBOUND.backClearance + REBOUND.returnDistance;
  const travel = Math.min(Math.max(0, start - safe), Math.max(0, sta) / REBOUND.staminaPerMetre);
  const stamina = Math.min(Math.max(0, sta), Math.ceil(travel * REBOUND.staminaPerMetre));
  return { inward, start, end: start - travel, depth: depth.at(y), stamina };
}

export function projectCornerDefense(plan: CornerDefensePlan, ring: RingGeometry, metre: number, share: number) {
  const y = ring.nativeDepth?.floor(plan.depth);
  if (y === undefined || !(metre > 0)) return;
  const span = ring.interiorAt?.(y);
  if (!span) return;
  const rope = plan.inward === 1 ? span[0] : span[1];
  const inward = plan.start + (plan.end - plan.start) * Math.max(0, Math.min(1, share));
  const x = rope + plan.inward * inward * metre;
  if (x < span[0] - Number.EPSILON || x > span[1] + Number.EPSILON) return;
  return { x, y };
}

export function cornerDefensePlan(
  u: CombatUnit,
  target: CombatUnit,
  ring: RingGeometry
): CornerDefensePlan | undefined {
  if (
    !u.sprite ||
    !target.sprite ||
    !u.spatialContinuity ||
    u.stance !== 'up' ||
    u.ko ||
    u.down ||
    u.held ||
    u.climbing ||
    u.onApron ||
    target.ko ||
    target.stance !== 'top'
  )
    return;
  return cornerDefenseRoute(
    u.sprite.x,
    u.sprite.y,
    target.sprite.x,
    availableStamina(u),
    stagePixelsPerMetre(u.unitScale),
    ring
  );
}

export async function defendCorner(bout: BasicTurnsBout, u: CombatUnit, target: CombatUnit): Promise<void> {
  const sprite = u.sprite;
  const plan = cornerDefensePlan(u, target, bout.stage.ring);
  if (!sprite || !plan || !bout.hasRopes() || bout.match.isSteelCage) {
    if (u.team === 'rival') return bout.advanceTurn();
    bout.logText = 'The corner defense is no longer available.';
    bout.phase = 'player_menu';
    bout.emitSnapshot();
    return;
  }
  const metre = () => stagePixelsPerMetre(u.unitScale);
  const hp = u.hp;
  const active = () => sprite.active && !u.ko && !u.down && !u.held && u.stance === 'up' && u.hp === hp;
  debitStamina(u, plan.stamina);
  u.ropeRebound = undefined;
  bout.logText = plan.stamina
    ? `${u.name} backs away from the corner! (-${plan.stamina} stamina)`
    : `${u.name} braces for the dive!`;
  bout.emitSnapshot();
  let interrupted = false;
  if (plan.start !== plan.end) {
    const projected = (share: number) => {
      const at = active() && !interrupted ? projectCornerDefense(plan, bout.stage.ring, metre(), share) : undefined;
      if (!at) {
        interrupted = true;
        return { x: sprite.x, y: sprite.y };
      }
      u.groundY = at.y;
      return at;
    };
    const end = projected(1);
    if (!interrupted) await walk(bout, u, end.x, end.y, undefined, false, projected);
  }
  if (!sprite.active || u.ko) return;
  if (!interrupted && active()) {
    u.guarding = true;
    sprite.setFlipX((target.sprite?.x ?? target.homeX) < sprite.x);
    setIdleExpression(u);
    bout.logText = `${u.name} is braced for the dive. Half damage until next turn.`;
  } else bout.logText = `${u.name}'s corner defense is interrupted.`;
  bout.emitSnapshot();
  bout.time.delayedCall(320, () => bout.advanceTurn());
}
