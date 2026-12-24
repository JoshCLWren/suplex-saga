import type { WrestlerAppearance } from '../../src/types';
import { CUTS } from '../../src/data/moves';
import { POSE_NAMES, type BodyPose, type Loop, type MoveFrame } from '../../src/data/moves/format';
import { cutFrame } from '../../src/systems/poseCut';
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

/** The loops in use: those in the game, with any drawn in this editor laid over them. */
export const loops = new Map<string, Loop[]>(Object.entries(CUTS) as Array<[string, Loop[]]>);
let cache = new WeakMap<Puppet, Map<string, ReturnType<typeof cutFrame>>>();
export const forgetCuts = (): void => void (cache = new WeakMap());

function cutPose(puppet: Puppet, pose: BodyPose['p']): ReturnType<typeof cutFrame> | undefined {
  const drawn = loops.get(pose);
  if (!drawn?.length) return undefined;
  const mine = cache.get(puppet) ?? new Map<string, ReturnType<typeof cutFrame>>();
  cache.set(puppet, mine);
  const [sx, sy] = dollFrameOrigin(POSE_INDEX[pose]);
  const cut = mine.get(pose) ?? cutFrame(puppet, sx, sy, DOLL_FRAME_W, DOLL_FRAME_H, drawn);
  mine.set(pose, cut);
  return cut;
}

/** Where a pose has paint, for snapping him to the mat: body heights from his middle, y downwards. */
export function paintedPoints(puppet: Puppet, pose: BodyPose['p']): Array<[number, number]> {
  const [sx, sy] = dollFrameOrigin(POSE_INDEX[pose]);
  const { data } = puppet.getContext('2d')!.getImageData(sx, sy, DOLL_FRAME_W, DOLL_FRAME_H);
  const points: Array<[number, number]> = [];
  for (let y = 0; y < DOLL_FRAME_H; y++) {
    for (let x = 0; x < DOLL_FRAME_W; x++) {
      // faint pixels are the soft edge, not him
      if (data[(y * DOLL_FRAME_W + x) * 4 + 3] < 128) continue;
      points.push([(x - DOLL_FRAME_W / 2) / DOLL_STANDING_PX, (y + DOLL_STANDING_PX / 2 - FEET_Y) / DOLL_STANDING_PX]);
    }
  }
  return points;
}

/** `side` is 1 for the attacker (he looks towards positive x) and -1 for the opponent. */
export function drawBody(ctx: CanvasRenderingContext2D, puppet: Puppet, b: BodyPose, side: 1 | -1, stage: Stage, layer: 'part' | 'rest' = 'rest'): void {
  const cut = b.tuck ? cutPose(puppet, b.p) : undefined;
  if (!cut && layer === 'part') return;
  const [sx, sy] = cut ? [0, 0] : dollFrameOrigin(POSE_INDEX[b.p]);
  const s = stage.unit / DOLL_STANDING_PX;
  ctx.save();
  ctx.translate(stage.x + b.x * stage.unit, stage.y - (b.y + 0.5) * stage.unit);
  ctx.rotate((b.r * Math.PI) / 180);
  ctx.scale(b.f * side * s, s);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(cut ? cut[layer] : puppet, sx, sy, DOLL_FRAME_W, DOLL_FRAME_H, -DOLL_FRAME_W / 2, DOLL_STANDING_PX / 2 - FEET_Y, DOLL_FRAME_W, DOLL_FRAME_H);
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
