import type { CombatUnit } from './types';
import type { RingGeometry } from '../stage/types';
import type { BattleScene } from '../BattleScene';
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

export type RopeBout = ArenaBout & TimingBout & Pick<BattleScene, 'logText' | 'emitSnapshot' | 'finishTurn'>;

export async function runRebound(bout: RopeBout, u: CombatUnit, target: CombatUnit): Promise<void> {
  const sprite = u.sprite;
  const route = reboundPlan(u, target, bout.stage.ring);
  if (!sprite || !route || !payRebound(u, route)) {
    if (u.team === 'rival') return bout.finishTurn(u);
    bout.phase = 'player_menu';
    bout.emitSnapshot();
    return;
  }
  const floor = sprite.y;
  const hp = u.hp;
  bout.logText = `${u.name} runs to the ropes! (-${route.stamina} stamina)`;
  bout.emitSnapshot();
  await walk(bout, u, route.contact, floor, undefined, true);
  if (!sprite.active || u.ko) return;
  sprite.setFlipX(route.facing < 0);
  giveRopes(bout, route.rope);
  // Feet stay on the mat while the upper body leans back onto the rope.
  await tween(bout, {
    targets: sprite,
    angle: -route.facing * REBOUND.contactLeanDegrees,
    duration: REBOUND.contactMs,
  });
  if (!sprite.active || u.ko) return;
  await tween(bout, { targets: sprite, angle: 0, duration: REBOUND.contactMs });
  await walk(bout, u, route.exit, floor, undefined, true);
  if (!sprite.active || u.ko) return;
  u.groundY = floor;
  setIdleExpression(u);
  if (u.stance === 'up' && u.hp === hp && !u.held && !u.down) u.ropeRebound = { hp };
  bout.logText = `${u.name} rebounds! +${reboundBonus(u)} momentum for next attack`;
  bout.emitSnapshot();
  bout.finishTurn(u);
}
