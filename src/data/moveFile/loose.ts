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

/** One step on. A new weight starts at rest. */
export function swing(weight: Weight | undefined, { root, rest, reach, firm, give }: Hang): Weight {
  if (!weight) return { at: rest, before: rest };
  const speed = scale(sub(weight.at, weight.before), 1 / STEP);
  // damped a little short of critical, so it overshoots once and settles
  const drag = scale(speed, -1.4 * Math.sqrt(firm));
  const pull = add(add(GRAVITY, scale(sub(rest, weight.at), firm)), drag);
  let at = add(weight.at, add(sub(weight.at, weight.before), scale(pull, STEP * STEP)));
  const trail = sub(at, rest);
  if (give !== undefined && length(trail) > give) at = add(rest, scale(unit(trail), give));
  const out = sub(at, root);
  if (length(out) > reach) at = add(root, scale(unit(out), reach));
  if (at[1] < FLOOR) at = [at[0], FLOOR, at[2]];
  return { at, before: weight.at };
}
