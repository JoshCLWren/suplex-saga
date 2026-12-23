import type { WrestlerAppearance } from '../../src/types';
import { POSE_NAMES, type BodyPose, type MoveFrame } from '../../src/data/moves/format';
import { DOLL_FRAME_H, DOLL_FRAME_W, DOLL_STANDING_PX, dollFrameOrigin, drawDollSheet, DOLL_SHEET_H, DOLL_SHEET_W } from '../../src/systems/paperDoll';

export const POSE_INDEX = Object.fromEntries(POSE_NAMES.map((p, i) => [p, i])) as Record<(typeof POSE_NAMES)[number], number>;
const FEET_Y = 220;

export type Puppet = HTMLCanvasElement;

export function makePuppet(look: WrestlerAppearance): Puppet {
  const c = document.createElement('canvas');
  c.width = DOLL_SHEET_W;
  c.height = DOLL_SHEET_H;
  drawDollSheet(c.getContext('2d')!, look);
  return c;
}

export interface Stage {
  /** Screen position of the opponent's starting spot, and pixels per body height. */
  x: number;
  y: number;
  unit: number;
}

/** `side` is 1 for the attacker (he looks towards positive x) and -1 for the opponent. */
export function drawBody(ctx: CanvasRenderingContext2D, puppet: Puppet, b: BodyPose, side: 1 | -1, stage: Stage): void {
  const [sx, sy] = dollFrameOrigin(POSE_INDEX[b.p]);
  const s = stage.unit / DOLL_STANDING_PX;
  ctx.save();
  ctx.translate(stage.x + b.x * stage.unit, stage.y - (b.y + 0.5) * stage.unit);
  ctx.rotate((b.r * Math.PI) / 180);
  ctx.scale(b.f * side * s, s);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(puppet, sx, sy, DOLL_FRAME_W, DOLL_FRAME_H, -DOLL_FRAME_W / 2, DOLL_STANDING_PX / 2 - FEET_Y, DOLL_FRAME_W, DOLL_FRAME_H);
  ctx.restore();
}

export function drawFrame(ctx: CanvasRenderingContext2D, a: Puppet, d: Puppet, f: MoveFrame, stage: Stage, between?: () => void): void {
  const order: Array<'a' | 'd'> = f.front === 'a' ? ['d', 'a'] : ['a', 'd'];
  for (const who of order) {
    drawBody(ctx, who === 'a' ? a : d, f[who], who === 'a' ? 1 : -1, stage);
    if (who === 'a') between?.();
  }
}
