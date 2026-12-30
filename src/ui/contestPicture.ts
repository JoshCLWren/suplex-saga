// The painted contests with the loud fan: your man and him at the table, or just after the punch.
import type { ContestId } from '../systems/fanContest';
import {
  BUILD_SCALE,
  FRAME_SCALE,
  POSE,
  dollImage,
  dollReady,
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
  // Every wrestler and fan is an OpenGame 3D character, painted from his model.
  const solid = (pose: number, x: number) => drawModelPose(ctx, man.model, pose, x * k, FLOOR * k, k / FRAME_SCALE);
  const fanSolid = (pose: number, x: number) => drawModelPose(ctx, fan.model, pose, x * k, FLOOR * k, k / FRAME_SCALE);

  if (shot.man === 'down') {
    solid(POSE.FLAT, MID - 90);
    fanSolid(POSE.IDLE, MID + 270);
    return;
  }
  if (!shot.table) {
    solid(POSE.STRIKE, MID - 165);
    fanSolid(POSE.IDLE, MID + 165);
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
  solid(POSE.SPOT, MID - 170);
  fanSolid(POSE.IDLE, MID + (CONTEST_HANDS[shot.fan]![0] - 384) * BUILD_SCALE[fan.build]);
}
