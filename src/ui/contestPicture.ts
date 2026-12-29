// The painted contests with the loud fan: your man and him at the table, or just after the punch.
import type { ContestId } from '../systems/fanContest';
import {
  BODY_SKIN_REF,
  BUILD_SCALE,
  FLOOR_Y,
  FRAME_SCALE,
  HEAD_NECK_X,
  HEAD_NECK_Y,
  HEAD_SCALE,
  OUTFIT_SKIN_REF,
  POSE,
  dollImage,
  dollReady,
  drawDoll,
  paintHead,
  readCell,
  tintByRegion,
} from '../systems/paperDoll';
import { drawModelPose } from '../scenes/three/modelSheet';
import type { WrestlerAppearance } from '../types';

export interface Shot {
  /** Your man's pose on the contest sheet, or flat on the floor. */
  man: 1 | 2 | 3 | 'down';
  /** The fan's cell on the sheet. */
  fan: number;
  table: boolean;
}

/** Only the two contests with painted poses have a picture: the other two keep the fan's face. */
export function contestShot(id: ContestId, won: boolean): Shot | null {
  if (id === 'arm_wrestle') return { man: won ? 1 : 2, fan: won ? 18 : 17, table: true };
  if (id === 'punch') return { man: won ? 3 : 'down', fan: won ? 21 : 22, table: false };
  return null;
}

const ROWS: readonly WrestlerAppearance['build'][] = ['lean', 'average', 'heavyweight', 'giant'];
export const manCell = (build: WrestlerAppearance['build'], pose: number): number => ROWS.indexOf(build) * 4 + pose;

type Point = readonly [x: number, y: number];
/** Neck and head tilt for each cell used, in the 768 units the cells were painted in. */
export const CONTEST_NECKS: Partial<Record<number, readonly [x: number, y: number, angle: number]>> = {
  1: [412, 268, 8],
  2: [253, 257, -8],
  3: [392, 181, 0],
  5: [411, 266, 8],
  6: [254, 257, -8],
  7: [393, 178, 0],
  9: [407, 262, 8],
  10: [271, 247, -8],
  11: [390, 161, 0],
  13: [404, 207, 8],
  14: [271, 185, -8],
  15: [392, 91, 0],
  17: [397, 265, 8],
  18: [268, 259, -8],
  21: [423, 206, 5],
  22: [374, 200, 0],
};
/** Where the hand sits in each arm wrestling cell, so that the two hands meet. */
export const CONTEST_HANDS: Partial<Record<number, Point>> = {
  1: [568, 344],
  2: [494, 310],
  5: [572, 344],
  6: [496, 304],
  9: [602, 412],
  10: [530, 340],
  13: [608, 376],
  14: [540, 300],
  17: [560, 316],
  18: [488, 312],
};

const VIEW_W = 960;
const MID = VIEW_W / 2;
const FLOOR = 715;
const SHEET_CELL = 384;
/** The rocking table: column 1 of the row under the fan's two. */
const TABLE = { column: 1, row: 6, bottom: 722 };

/** One body and head from the contest sheet, its feet at x. The fan faces back the other way. */
function paintMan(
  ctx: CanvasRenderingContext2D,
  a: WrestlerAppearance,
  cell: number,
  x: number,
  k: number,
  mirrored: boolean
): void {
  const body = document.createElement('canvas');
  body.width = body.height = SHEET_CELL;
  const layer = body.getContext('2d')!;
  const art = readCell('doll_contest', cell, 4, SHEET_CELL);
  const out = layer.createImageData(SHEET_CELL, SHEET_CELL);
  out.data.set(art.data);
  const mask = readCell('doll_mask_contest', cell, 4, SHEET_CELL).data;
  tintByRegion(out.data, mask, a, a.primaryColor, a.outfit ? OUTFIT_SKIN_REF[a.outfit] : BODY_SKIN_REF);
  layer.putImageData(out, 0, 0);

  const s = k * BUILD_SCALE[a.build];
  const left = x * k - 384 * s;
  const top = FLOOR * k - FLOOR_Y[a.build] * s;
  const h = HEAD_SCALE * s;
  ctx.save();
  if (mirrored) {
    ctx.translate(2 * x * k, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(body, left, top, 768 * s, 768 * s);
  const [nx, ny, angle] = CONTEST_NECKS[cell]!;
  ctx.translate(left + nx * s, top + ny * s);
  ctx.rotate((angle * Math.PI) / 180);
  ctx.drawImage(paintHead(a, a.primaryColor), -HEAD_NECK_X * h, -HEAD_NECK_Y * h, 768 * h, 768 * h);
  ctx.restore();
  body.width = body.height = 0;
}

export function drawContest(
  canvas: HTMLCanvasElement,
  man: WrestlerAppearance,
  fan: WrestlerAppearance,
  shot: Shot
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx || !dollReady()) return;
  const k = canvas.width / VIEW_W;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  // a 3D man is his own pictures; the fan, in street clothes, is painted
  const model = man.outfit ? undefined : man.model;
  const solid = (pose: number, x: number) => drawModelPose(ctx, model!, pose, x * k, FLOOR * k, k / FRAME_SCALE);

  if (shot.man === 'down') {
    if (model) solid(POSE.FLAT, MID - 90);
    else drawDoll(ctx, man, [{ pose: POSE.FLAT, x: (MID - 90) * k, y: FLOOR * k }], k);
    paintMan(ctx, fan, shot.fan, MID + 270, k, true);
    return;
  }
  const cell = manCell(man.build, shot.man);
  if (!shot.table) {
    if (model) solid(POSE.STRIKE, MID - 165);
    else paintMan(ctx, man, cell, MID - 165, k, false);
    paintMan(ctx, fan, shot.fan, MID + 165, k, true);
    return;
  }
  // the table goes down first: in front, it would hide the hands
  ctx.drawImage(
    dollImage('doll_contest')!,
    TABLE.column * SHEET_CELL,
    TABLE.row * SHEET_CELL,
    SHEET_CELL,
    SHEET_CELL,
    (MID - 384) * k,
    (FLOOR - TABLE.bottom) * k,
    768 * k,
    768 * k
  );
  // a 3D man reaches about this far in front of his feet, in painted units, to meet the fan's fist
  if (model) solid(POSE.SPOT, MID - 170);
  else paintMan(ctx, man, cell, MID - (CONTEST_HANDS[cell]![0] - 384) * BUILD_SCALE[man.build], k, false);
  paintMan(ctx, fan, shot.fan, MID + (CONTEST_HANDS[shot.fan]![0] - 384) * BUILD_SCALE[fan.build], k, true);
}
