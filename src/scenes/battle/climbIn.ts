// Getting back in from the floor: up onto the apron, through the ropes, then he walks to his spot.
import Phaser from 'phaser';
import { POSE } from '../../systems/paperDoll';
import type { CombatUnit } from './types';
import { APRON_DEPTH } from './tuning';
import { applyUnitFacing, setIdleExpression } from './posing';
import { tween, walk } from './timing';
import type { PosingBout } from './posing';
import type { TimingBout } from './timing';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type ClimbInBout = Pick<BattleScene, 'outside' | 'ringBox' | 'stage'> & PosingBout & TimingBout;

/**
 * Call once the view is back on the ring and he is standing at his spot: he starts again outside the
 * nearer side rope. While somebody else is still on the floor there are no ropes in view to climb.
 */
export async function climbIn(
  bout: ClimbInBout,
  u: CombatUnit,
  onTheWay?: { at: { x: number; y: number }; strike: (dir: 1 | -1) => Promise<void> }
): Promise<void> {
  const s = u.sprite;
  if (!s || bout.outside.size > 0) return;
  const rest = { x: s.x, y: s.y };
  const depth = s.depth;
  const tall = u.visibleHeight;
  const { left, right, top, bottom } = bout.ringBox;
  // with something to do from the apron he comes up on the side nearer to it
  const near = onTheWay?.at ?? rest;
  const dir = near.x < (left + right) / 2 ? -1 : 1;
  const floor = Phaser.Math.Clamp(near.y, top, bottom);
  const leftRope = bout.stage.ring.ropeAt?.(floor) ?? left;
  const ropeX = dir > 0 ? left + right - leftRope : leftRope;

  u.shadow?.setVisible(false);
  s.setPosition(ropeX + dir * tall * 0.3, floor + tall * 0.3)
    .setFlipX(dir > 0)
    .setDepth(APRON_DEPTH + 3)
    .setFrame(POSE.HANG);
  // hauls himself up by the ropes
  await tween(bout, { targets: s, x: ropeX + dir * tall * 0.16, y: floor, duration: 380, ease: 'Sine.easeOut' });
  s.setFrame(POSE.CLING);
  await tween(bout, { targets: s, angle: -dir * 14, duration: 220, yoyo: true });
  await onTheWay?.strike(dir);
  // and steps through them
  s.setFrame(POSE.AIRBORNE);
  await tween(bout, { targets: s, x: ropeX - dir * tall * 0.25, angle: -dir * 24, duration: 280 });
  s.setAngle(0).setDepth(depth).setFrame(POSE.IDLE);
  u.shadow?.setVisible(true);
  await walk(bout, u, rest.x, rest.y);
  applyUnitFacing(u);
  setIdleExpression(u);
}
