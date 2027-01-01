import type { CombatUnit } from './types';
import type { RingGeometry } from '../stage/types';
import type { BattleScene } from '../BattleScene';
import { finishPaidAction } from './turnStamina';
import { captureReboundTraversal, projectReboundTraversal } from './reboundProjection';
import { stagePixelsPerMetre } from '../three/modelScale';
import { giveRopes, type ArenaBout } from './arena';
import { setIdleExpression } from './posing';
import { tween, walk, type TimingBout } from './timing';

import { planRebound, payRebound, reboundBonus, REBOUND, type ReboundPlan } from './reboundRules';

export function reboundPlan(u: CombatUnit, target: CombatUnit, ring: RingGeometry): ReboundPlan | null {
  if (
    !u.sprite ||
    !target.sprite ||
    !u.spatialContinuity ||
    !ring.interiorAt ||
    u.stance !== 'up' ||
    u.down ||
    u.held ||
    u.climbing ||
    u.onApron ||
    u.ko
  )
    return null;
  return planRebound(u.sprite.x, target.sprite.x, ring.interiorAt(u.sprite.y), stagePixelsPerMetre(u.unitScale));
}

export type RopeBout = ArenaBout &
  TimingBout &
  Pick<BattleScene, 'logText' | 'emitSnapshot' | 'finishTurn' | 'resumePaidAction'>;

export async function runRebound(bout: RopeBout, u: CombatUnit, target: CombatUnit): Promise<void> {
  const sprite = u.sprite;
  const route = reboundPlan(u, target, bout.stage.ring);
  if (!sprite || !route || !payRebound(u, route)) {
    if (u.team === 'rival') return bout.finishTurn(u);
    bout.phase = 'player_menu';
    bout.emitSnapshot();
    return;
  }
  const traversal = captureReboundTraversal(
    route,
    sprite.x,
    sprite.y,
    u.homeY,
    stagePixelsPerMetre(u.unitScale),
    bout.stage.ring
  );
  const hp = u.hp;
  let interrupted = false;
  const point = (leg: Parameters<typeof projectReboundTraversal>[1], progress: number) =>
    projectReboundTraversal(traversal, leg, progress, u.homeY, stagePixelsPerMetre(u.unitScale), bout.stage.ring);
  const active = () => sprite.active && !u.ko && u.stance === 'up' && !u.down && !u.held && u.hp === hp;
  const projected = (leg: Parameters<typeof projectReboundTraversal>[1], progress: number) => {
    const at = !interrupted && active() ? point(leg, progress) : undefined;
    if (!at) {
      interrupted = true;
      return { x: sprite.x, y: sprite.y };
    }
    u.groundY = at.y;
    return at;
  };
  const finishInterrupted = () => {
    if (!sprite.active || u.ko) return;
    sprite.setAngle(0);
    if (!u.held) setIdleExpression(u);
    bout.logText = `${u.name}'s rope run is interrupted.`;
    bout.emitSnapshot();
    bout.finishTurn(u);
  };
  const travel = async (leg: 'approach' | 'return') => {
    const end = point(leg, 1);
    if (!end || !active()) return false;
    await walk(bout, u, end.x, end.y, undefined, true, (progress) => projected(leg, progress));
    return !interrupted && active();
  };
  const plant = () => {
    const at = projected('contact', 1);
    if (!interrupted) sprite.setPosition(at.x, at.y);
  };
  bout.logText = `${u.name} runs to the ropes! (-${route.stamina} stamina)`;
  bout.emitSnapshot();
  if (!(await travel('approach'))) return finishInterrupted();
  sprite.setFlipX(route.facing < 0);
  const contact = point('contact', 1);
  if (!contact) return finishInterrupted();
  plant();
  giveRopes(bout, contact.rope);
  // Keep the planted pivot on the physical rope even when the viewport changes.
  await tween(bout, {
    targets: sprite,
    angle: -route.facing * REBOUND.contactLeanDegrees,
    duration: REBOUND.contactMs,
    onUpdate: plant,
  });
  if (interrupted || !active()) return finishInterrupted();
  await tween(bout, { targets: sprite, angle: 0, duration: REBOUND.contactMs, onUpdate: plant });
  if (interrupted || !active() || !(await travel('return'))) return finishInterrupted();
  u.groundY = sprite.y;
  setIdleExpression(u);
  u.ropeRebound = { hp };
  bout.logText = `${u.name} rebounds! +${reboundBonus(u)} momentum for next attack`;
  bout.emitSnapshot();
  finishPaidAction(bout, u);
}
