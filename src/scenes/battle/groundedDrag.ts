import { canSpendStamina, debitStamina } from './turnStamina';
import { finishPaidAction } from './turnStamina';
import { matchSpec } from '../../data/moveFile/catalogue';
import { MATCH_STAGE_TURN } from '../three/matchAngle';
import { stagePixelsPerMetre } from '../three/modelScale';
import { depthScale } from '../stage/groundedTravel';
import type { RingGeometry } from '../stage/types';
import type { CombatUnit } from './types';
import { REBOUND } from './reboundRules';
import { groundedDragFile } from './groundedDragFile';
import type { BattleScene } from '../BattleScene';

const MIN_DRAG_METRES = 0.5;
type DragBout = Pick<
  BattleScene,
  'stage' | 'match' | 'outside' | 'hasRopes' | 'logText' | 'emitSnapshot' | 'finishTurn' | 'phase'
> &
  Partial<Pick<BattleScene, 'resumePaidAction'>>;

export function dragPlan(
  bout: Pick<DragBout, 'stage' | 'match' | 'outside' | 'hasRopes'>,
  u: CombatUnit,
  target: CombatUnit
) {
  if (
    !u.spatialContinuity ||
    !target.spatialContinuity ||
    u.stance !== 'up' ||
    target.stance !== 'down' ||
    !u.sprite ||
    !target.sprite
  )
    return;
  if (!bout.hasRopes() || bout.match.isSteelCage || bout.match.isGauntlet || bout.outside.size) return;
  return groundedDragPlan(u, target, bout.stage.ring);
}

export function groundedDragPlan(u: CombatUnit, target: CombatUnit, ring: RingGeometry) {
  if (
    !u.spatialContinuity ||
    !target.spatialContinuity ||
    !u.sprite ||
    !target.sprite ||
    u.stance !== 'up' ||
    target.stance !== 'down'
  )
    return;
  const t = target.sprite;
  const depth = ring.nativeDepth;
  const metre = stagePixelsPerMetre(u.unitScale);
  const scale = depthScale(ring, t.y, metre);
  if (!depth || scale === undefined || !ring.interiorAt) return;
  const span = ring.interiorAt(depth.floor(0));
  const centre = (span[0] + span[1]) / 2;
  const direction = u.sprite.x <= t.x ? 1 : -1;
  const x = (direction * (centre - t.x)) / metre;
  const z = -depth.at(t.y) / scale;
  const cos = Math.cos(MATCH_STAGE_TURN),
    sin = Math.sin(MATCH_STAGE_TURN);
  const travel = [cos * x - sin * z, sin * x + cos * z] as const;
  const distance = Math.hypot(...travel);
  if (distance < MIN_DRAG_METRES) return;
  return {
    travel,
    direction,
    yaw: target.sprite.flipX === direction < 0 ? 0 : 180,
    stamina: REBOUND.baseStamina + Math.ceil(distance * REBOUND.staminaPerMetre),
  } as const;
}

export async function runGroundedDrag(bout: DragBout, u: CombatUnit, target: CombatUnit): Promise<boolean> {
  const plan = dragPlan(bout, u, target);
  if (!plan || !canSpendStamina(u, plan.stamina)) return false;
  const file = groundedDragFile(plan.travel, plan.yaw, target.lieFace === 'down');
  bout.logText = `${u.name} drags ${target.name} toward the center.`;
  bout.emitSnapshot();
  const played = await bout.stage.play({
    attacker: u,
    target,
    move: matchSpec(file),
    internalFile: file,
    groundedTravel: { direction: plan.direction },
    outcome: 'land',
    impactDamage: 0,
    onImpact: () => {},
  });
  if (!played) {
    bout.logText = 'No safe drag route to the center. No stamina spent.';
    return false;
  }
  debitStamina(u, plan.stamina);
  target.lieX = target.sprite?.x ?? target.lieX;
  target.ropeRebound = undefined;
  finishPaidAction(bout, u);
  return true;
}
