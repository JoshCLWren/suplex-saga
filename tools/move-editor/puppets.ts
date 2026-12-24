import type { WrestlerAppearance } from '../../src/types';
import { cutId, loopsOf } from '../../src/data/moves';
import { POSE_NAMES, type BodyPose, type MoveFrame, type Piece } from '../../src/data/moves/format';
import { cutPose, type CutPose } from '../../src/systems/poseCut';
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

const cache = new WeakMap<Puppet, Map<string, CutPose>>();

function cutOf(puppet: Puppet, b: BodyPose): CutPose | undefined {
  const id = cutId(b);
  if (!id) return undefined;
  const mine = cache.get(puppet) ?? new Map<string, CutPose>();
  cache.set(puppet, mine);
  const [sx, sy] = dollFrameOrigin(POSE_INDEX[b.p]);
  const cut = mine.get(id) ?? cutPose(puppet, sx, sy, DOLL_FRAME_W, DOLL_FRAME_H, b.tuck ? loopsOf(b) : [], b.pieces ?? []);
  mine.set(id, cut);
  return cut;
}

/**
 * Draws him with the frame's top left corner at the origin. 'part' is whatever goes behind the other man,
 * and 'rest' is everything else.
 */
export function drawPose(ctx: CanvasRenderingContext2D, puppet: Puppet, b: BodyPose, layer: 'part' | 'rest'): void {
  const cut = cutOf(puppet, b);
  const pieces = (where: Piece['layer']) =>
    (b.pieces ?? []).forEach((p, i) => {
      if (p.layer !== where || !cut) return;
      ctx.save();
      ctx.translate(p.joint[0] + p.x, p.joint[1] + p.y);
      ctx.rotate((p.r * Math.PI) / 180);
      ctx.drawImage(cut.pieces[i], -p.joint[0], -p.joint[1]);
      ctx.restore();
    });
  if (layer === 'part') {
    if (cut?.tuck) ctx.drawImage(cut.tuck, 0, 0);
    return pieces('under');
  }
  pieces('back');
  if (cut) ctx.drawImage(cut.rest, 0, 0);
  else {
    const [sx, sy] = dollFrameOrigin(POSE_INDEX[b.p]);
    ctx.drawImage(puppet, sx, sy, DOLL_FRAME_W, DOLL_FRAME_H, 0, 0, DOLL_FRAME_W, DOLL_FRAME_H);
  }
  pieces('front');
}

/** Room round the frame for a limb turned past its edge. */
const SPARE = 64;

/** Where a pose has paint, for snapping him to the mat: body heights from his middle, y downwards. */
export function paintedPoints(puppet: Puppet, b: BodyPose): Array<[number, number]> {
  const c = document.createElement('canvas');
  c.width = DOLL_FRAME_W + SPARE * 2;
  c.height = DOLL_FRAME_H + SPARE * 2;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.translate(SPARE, SPARE);
  drawPose(ctx, puppet, b, 'part');
  drawPose(ctx, puppet, b, 'rest');
  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  const points: Array<[number, number]> = [];
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      // faint pixels are the soft edge, not him
      if (data[(y * c.width + x) * 4 + 3] < 128) continue;
      points.push([(x - SPARE - DOLL_FRAME_W / 2) / DOLL_STANDING_PX, (y - SPARE + DOLL_STANDING_PX / 2 - FEET_Y) / DOLL_STANDING_PX]);
    }
  }
  return points;
}

/** `side` is 1 for the attacker (he looks towards positive x) and -1 for the opponent. */
export function drawBody(ctx: CanvasRenderingContext2D, puppet: Puppet, b: BodyPose, side: 1 | -1, stage: Stage, layer: 'part' | 'rest' = 'rest'): void {
  const s = stage.unit / DOLL_STANDING_PX;
  ctx.save();
  ctx.translate(stage.x + b.x * stage.unit, stage.y - (b.y + 0.5) * stage.unit);
  ctx.rotate((b.r * Math.PI) / 180);
  ctx.scale(b.f * side * s, s);
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(-DOLL_FRAME_W / 2, DOLL_STANDING_PX / 2 - FEET_Y);
  drawPose(ctx, puppet, b, layer);
  ctx.restore();
}

export function drawFrame(ctx: CanvasRenderingContext2D, a: Puppet, d: Puppet, f: MoveFrame, stage: Stage, between?: () => void): void {
  const order: Array<'a' | 'd'> = f.front === 'a' ? ['d', 'a'] : ['a', 'd'];
  // tucked parts go down first, behind both men
  drawBody(ctx, d, f.d, -1, stage, 'part');
  drawBody(ctx, a, f.a, 1, stage, 'part');
  for (const who of order) {
    drawBody(ctx, who === 'a' ? a : d, f[who], who === 'a' ? 1 : -1, stage);
    if (who === 'a') between?.();
  }
}
