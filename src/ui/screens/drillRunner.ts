import { GYM } from '../../data/arenaFile/gym';
import { ropeContactX, reboundLean, REBOUND } from '../../scenes/battle/reboundRules';
import { supportAtlasMetre, SUPPORT_GROUND_PX } from '../../scenes/three/modelScale';
import { DOLL_FRAME_H, DOLL_FRAME_W, dollFrameOrigin, runFrame, POSE } from '../../systems/paperDoll';
import { DRILL_LATE_MS, drillLegTime, type DrillRun } from '../../systems/gymDrills';

// Same actor presentation scale as the old training canvas; dimensions now share the real ring.
const DRILL_CELL_SCALE = 0.625;
const RUN_STEP_MS = 90; // Same cadence as match running approaches.
export const DRILL_VIEW = {
  width: 420,
  height: 170,
  floor: 155,
  metre: supportAtlasMetre * DRILL_CELL_SCALE,
  depth: 12,
};
const centre = DRILL_VIEW.width / 2;
const half = GYM.model.postX * DRILL_VIEW.metre;
const left = centre - half;
const right = centre + half;

export function drillRunner(run: DrillRun, reducedMotion = false) {
  const leg = run.grades.length;
  const duration = drillLegTime(leg);
  const towards: 1 | -1 = leg % 2 === 0 ? 1 : -1;
  const inbound: 1 | -1 = towards === 1 ? -1 : 1;
  const rope = towards === 1 ? right : left;
  const fromRope = towards === 1 ? left : right;
  const start = ropeContactX(fromRope, towards, DRILL_VIEW.metre);
  const end = ropeContactX(rope, inbound, DRILL_VIEW.metre);
  const share = Math.min(1, Math.max(0, run.elapsed / duration));
  const contacting = run.elapsed >= duration;
  // The existing late grading window is shorter than the match presentation. Fit its contact
  // lean/return inside that window without changing the input deadline or adding a scoring pause.
  const contactHalf = Math.min(REBOUND.contactMs, DRILL_LATE_MS / 2);
  const dwell = Math.min(DRILL_LATE_MS, Math.max(0, run.elapsed - duration));
  const lean = contacting ? Math.max(0, 1 - Math.abs(dwell - contactHalf) / contactHalf) : 0;
  const ready = Math.abs(run.elapsed - duration) <= DRILL_LATE_MS && !run.attempt;
  return {
    rope,
    fromRope,
    x: reducedMotion ? centre : start + share * (end - start),
    floor: DRILL_VIEW.floor,
    facing: contacting ? inbound : towards,
    degrees: reducedMotion || lean === 0 ? 0 : reboundLean(inbound) * lean,
    frame:
      reducedMotion || contacting ? POSE.IDLE : runFrame(run.elapsed / ((RUN_STEP_MS * duration) / drillLegTime(0))),
    share,
    ready,
    contacting,
  };
}

function segment(ctx: CanvasRenderingContext2D, a: number, y: number, b: number, yTo: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(a, y);
  ctx.lineTo(b, yTo);
  ctx.stroke();
}

/** Flat, lightweight training view of the same dimensions. The projected side segments meet the actor's depth. */
export function drawDrillRunner(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  run: DrillRun,
  reducedMotion = false
) {
  const pose = drillRunner(run, reducedMotion);
  const { width, height, floor, metre, depth } = DRILL_VIEW;
  ctx.fillStyle = '#1b2943';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#8d9cae';
  ctx.fillRect(left - depth, floor - depth, right - left + depth * 2, depth * 2);
  const post = (x: number, y: number) => {
    ctx.fillStyle = '#90a2b6';
    ctx.fillRect(x - 3, y - GYM.model.postHeight * metre, 6, GYM.model.postHeight * metre);
  };
  const ropes = GYM.model.ropeHeights;
  const heights = [ropes.bottom, ropes.middle, ropes.top];
  const sideColor = (x: number) => (pose.ready && pose.rope === x ? '#ffdb60' : '#e65b69');
  for (const edge of [left, right]) post(edge + (edge === left ? depth : -depth), floor - depth);
  for (const h of heights) {
    const y = floor - h * metre;
    segment(ctx, left + depth, y - depth, right - depth, y - depth, '#748ebd');
    for (const edge of [left, right])
      segment(ctx, edge + (edge === left ? depth : -depth), y - depth, edge, y, sideColor(edge));
  }
  const [sx, sy] = dollFrameOrigin(pose.frame);
  ctx.save();
  ctx.translate(pose.x, pose.floor);
  ctx.rotate((pose.degrees * Math.PI) / 180);
  ctx.scale(pose.facing, 1);
  ctx.drawImage(
    sheet,
    sx,
    sy,
    DOLL_FRAME_W,
    DOLL_FRAME_H,
    (-DOLL_FRAME_W * DRILL_CELL_SCALE) / 2,
    -SUPPORT_GROUND_PX * DRILL_CELL_SCALE,
    DOLL_FRAME_W * DRILL_CELL_SCALE,
    DOLL_FRAME_H * DRILL_CELL_SCALE
  );
  ctx.restore();
  for (const h of heights) {
    const y = floor - h * metre;
    for (const edge of [left, right])
      segment(ctx, edge, y, edge + (edge === left ? -depth : depth), y + depth, sideColor(edge));
  }
  for (const edge of [left, right]) post(edge + (edge === left ? -depth : depth), floor + depth);
  return pose;
}
