/**
 * The weight of a limb nobody has posed: its end is a small weight that gravity pulls down and the muscles pull
 * back towards where it would rest. Stepped from the start of the move in fixed steps, so a moment always looks
 * the same, scrubbed or played.
 */
import { add, length, scale, sub, unit, type Vec } from './vec';

export const STEP = 1 / 60;
const GRAVITY: Vec = [0, -9.8, 0];
/** Ends rest on the mat, not in it. */
const FLOOR = 0.06;

export interface Weight {
  at: Vec;
  before: Vec;
}

export interface Hang {
  /** The shoulder, hip or neck it swings from. */
  root: Vec;
  /** Where the end would be with no weight: it follows the body. */
  rest: Vec;
  /** As far as the end can get from the root. */
  reach: number;
  /** How hard the muscles pull back. Higher is stiffer. */
  firm: number;
  /** A braced part never trails further than this from where it would rest. */
  give?: number;
}

/**
 * Lifts an end back onto the mat. A braced part stays within `give` of its rest along the mat too, unless its
 * rest is so far under the mat that no point is both: then the mat wins.
 */
function onMat([x, , z]: Vec, rest: Vec, give: number | undefined): Vec {
  const under = FLOOR - rest[1];
  if (give === undefined || Math.abs(under) > give) return [x, FLOOR, z];
  const [across, along] = [x - rest[0], z - rest[2]];
  const far = Math.hypot(across, along);
  const keep = Math.min(1, Math.sqrt(give * give - under * under) / (far || 1));
  return [rest[0] + across * keep, FLOOR, rest[2] + along * keep];
}

/** Bound a loose endpoint against the current posed body and mat.
 * Render sampling can use the same limits without advancing the saved physics weight. */
export function constrainHang(at: Vec, { root, rest, reach, give }: Hang): Vec {
  const trail = sub(at, rest);
  if (give !== undefined && length(trail) > give) at = add(rest, scale(unit(trail), give));
  const out = sub(at, root);
  if (length(out) > reach) at = add(root, scale(unit(out), reach));
  if (at[1] < FLOOR) at = onMat(at, rest, give);
  return at;
}

/** One step on. A new weight starts at rest. */
export function swing(weight: Weight | undefined, hang: Hang): Weight {
  const { rest, firm } = hang;
  if (!weight) return { at: rest, before: rest };
  const speed = scale(sub(weight.at, weight.before), 1 / STEP);
  // damped a little short of critical, so it overshoots once and settles
  const drag = scale(speed, -1.4 * Math.sqrt(firm));
  const pull = add(add(GRAVITY, scale(sub(rest, weight.at), firm)), drag);
  const at = add(weight.at, add(sub(weight.at, weight.before), scale(pull, STEP * STEP)));
  return { at: constrainHang(at, hang), before: weight.at };
}
