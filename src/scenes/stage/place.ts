// Where a man stands and which frame he shows.
import { POSE_NAMES, type BodyPose } from '../../data/moves';
import { frameOfPose } from '../../systems/paperDoll';
import { wrestlerSpriteUnit } from '../../systems/characterRenderer';
import type { CombatUnit } from '../BattleScene';
import type { Playing } from './types';

export const FEET_ORIGIN = 220 / 224;

/** Named poses are the sheet's first frames, in order; painted ones come after the unnamed rest. */
export const FRAME_OF = Object.fromEntries(POSE_NAMES.map((p) => [p, frameOfPose(p)])) as Record<BodyPose['p'], number>;

export const NAME_OF = new Map(Object.entries(FRAME_OF).map(([p, frame]) => [frame, p as BodyPose['p']]));

export function middle(u: CombatUnit): { x: number; y: number; r: number } {
  const s = u.sprite!;
  const half = u.visibleHeight / 2;
  return { x: s.x + Math.sin(s.rotation) * half, y: s.y - Math.cos(s.rotation) * half, r: s.angle };
}

export function put(u: CombatUnit, x: number, y: number, r: number, frame: number, flip: boolean, depth: number): void {
  const half = u.visibleHeight / 2;
  const rad = (r * Math.PI) / 180;
  u.sprite!.setOrigin(0.5, FEET_ORIGIN)
    .setScale(u.unitScale * wrestlerSpriteUnit(u.spriteKey))
    .setFrame(frame)
    .setFlipX(flip)
    .setAngle(r)
    .setPosition(x - Math.sin(rad) * half, y + Math.cos(rad) * half)
    .setDepth(depth);
}

export function pose(
  m: Playing,
  u: CombatUnit,
  b: BodyPose,
  side: 1 | -1,
  ox: number,
  floor: number,
  depth: number
): void {
  const half = u.visibleHeight / 2;
  put(
    u,
    ox + m.dir * b.x * m.unit,
    floor - b.y * m.unit - half,
    b.r * m.dir,
    FRAME_OF[b.p],
    b.f * side * m.dir < 0,
    depth
  );
  u.groundY = floor;
}
