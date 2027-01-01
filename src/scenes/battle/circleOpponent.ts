import type { CombatUnit } from './types';
import type { RingGeometry } from '../stage/types';
import type { BattleScene } from '../BattleScene';
import { stagePixelsPerMetre } from '../three/modelScale';
import { setIdleExpression } from './posing';
import { walk } from './timing';
import { rearStance } from './unitRules';
import { matPoint, planFacingRoute, projectMat, type FacingIntent, type FacingRoute } from './facingRoute';

const grounded = (u: CombatUnit) =>
  Boolean(u.sprite && u.spatialContinuity && !u.ko && !u.down && !u.held && !u.climbing && !u.onApron);
export function circlePlan(
  u: CombatUnit,
  target: CombatUnit,
  intent: FacingIntent,
  ring: RingGeometry
): FacingRoute | undefined {
  if (
    !u.sprite ||
    !target.sprite ||
    !grounded(u) ||
    !grounded(target) ||
    u.stance !== 'up' ||
    (target.stance !== 'up' && target.stance !== 'back')
  )
    return;
  const side = rearStance(u, target);
  if (intent === 'front' && (target.stance !== 'back' || side !== 'back')) return;
  if (intent === 'rear' && side !== 'up') return;
  return planFacingRoute(u.sprite, target.sprite, intent, stagePixelsPerMetre(u.unitScale), ring);
}
type CircleBout = Pick<
  BattleScene,
  | 'match'
  | 'matchToken'
  | 'scene'
  | 'phase'
  | 'stage'
  | 'hasRopes'
  | 'time'
  | 'tweens'
  | 'phaserScene'
  | 'emitSnapshot'
  | 'logText'
>;
export type CircleOutcome = 'done' | 'refused' | 'interrupted';

export async function circleOpponent(
  bout: CircleBout,
  u: CombatUnit,
  target: CombatUnit,
  intent: FacingIntent,
  charge = (cost: number) => {
    if (u.sta < cost) return false;
    u.sta -= cost;
    return true;
  }
): Promise<CircleOutcome> {
  const plan = circlePlan(u, target, intent, bout.stage.ring),
    sprite = u.sprite,
    other = target.sprite;
  if (
    !plan ||
    !sprite?.active ||
    !other?.active ||
    !bout.scene.isActive() ||
    bout.match.format !== '1v1' ||
    !bout.hasRopes() ||
    bout.match.isSteelCage ||
    !charge(plan.stamina)
  )
    return 'refused';
  u.ropeRebound = undefined;
  const token = bout.matchToken,
    hp = u.hp,
    targetHp = target.hp,
    targetStance = target.stance,
    flip = other.flipX;
  const active = () =>
    bout.matchToken === token &&
    bout.scene.isActive() &&
    sprite.active &&
    other.active &&
    grounded(u) &&
    grounded(target) &&
    u.stance === 'up' &&
    u.hp === hp &&
    target.hp === targetHp &&
    target.stance === targetStance &&
    other.flipX === flip;
  let stopped = false;
  const metre = () => stagePixelsPerMetre(u.unitScale);
  const targetStill = () => {
    const expected = projectMat(plan.target, bout.stage.ring);
    // Same two-centimetre native entry tolerance for a fixed grounded actor.
    return expected && Math.hypot(expected.x - other.x, expected.y - other.y) <= metre() * 0.02;
  };
  bout.logText =
    u.name +
    ' circles ' +
    (intent === 'front' ? 'in front of' : 'behind') +
    ' ' +
    target.name +
    '! (-' +
    plan.stamina +
    ' stamina)';
  bout.emitSnapshot();
  for (let i = 1; i < plan.points.length; i++) {
    const a = plan.points[i - 1],
      b = plan.points[i];
    const end = projectMat(b, bout.stage.ring);
    if (!end || !active() || !targetStill()) {
      stopped = true;
      break;
    }
    const project = (share: number) => {
      const t = Math.max(0, Math.min(1, share));
      const point =
        !stopped && active() && targetStill()
          ? projectMat({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }, bout.stage.ring)
          : undefined;
      if (!point) {
        stopped = true;
        return { x: sprite.x, y: sprite.y };
      }
      u.groundY = point.y;
      return point;
    };
    await walk(bout, u, end.x, end.y, undefined, false, project);
    if (stopped || !active() || !targetStill()) {
      stopped = true;
      break;
    }
  }
  if (!sprite.active || !active()) {
    if (sprite.active && !u.held) setIdleExpression(u);
    return 'interrupted';
  }
  if (stopped || !targetStill()) {
    bout.logText = u.name + "'s approach was interrupted.";
    setIdleExpression(u);
    bout.emitSnapshot();
    return 'interrupted';
  }
  sprite.setFlipX(other.x < sprite.x);
  u.groundY = sprite.y;
  setIdleExpression(u);
  bout.logText = u.name + ' is now ' + (intent === 'front' ? 'in front of' : 'behind') + ' ' + target.name + '.';
  bout.emitSnapshot();
  return 'done';
}
