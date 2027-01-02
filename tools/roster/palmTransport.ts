/** Offline only. All directions in the same posed world frame, ordered lift → contact. */
import type { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import {
  about,
  cross,
  frame,
  inverse,
  times,
  arc,
  dot,
  length,
  scale,
  sub,
  turn,
  unit,
  type Vec,
} from '../../src/data/moveFile/vec';

const unknown = (reason: string) => ({ status: 'unknown', reason }) as const;
const valid = (v: Vec) => Number.isFinite(length(v)) && length(v) > 1e-6;

/** Use these goals as articulateWrist palm inputs, before flexion. Reverse for the same return path. */
export function transportPalmGoals(axes: readonly Vec[], contactNormal: Vec) {
  if (!axes.length || !axes.every(valid) || !valid(contactNormal)) return unknown('Missing or invalid hand direction');
  const path = axes.map(unit);
  const project = (v: Vec, a: Vec) => sub(v, scale(a, dot(v, a)));
  const last = path.length - 1;
  const down = project(unit(contactNormal), path[last]);
  if (length(down) < 1e-4) return unknown('Contact direction parallel to hand');
  const goals: Vec[] = [];
  goals[last] = unit(down);
  for (let i = last - 1; i >= 0; i--) {
    const from = path[i + 1],
      to = path[i];
    if (dot(from, to) < -0.9999) return unknown('Ambiguous half turn at ' + i);
    const goal = unit(project(turn(arc(from, to), goals[i + 1]), to));
    if (dot(goal, goals[i + 1]) <= 0) return unknown('Undersampled palm turn at ' + i);
    goals[i] = goal;
  }
  return { status: 'ok', goals } as const;
}

/** Find contact between flat and neutral. Repose from scratch on each probe and reapply the result.
 * gap returns the signed height in metres of the lowest hand skin, or undefined for an unsupported pose.
 * Requires a descending bracket. Never extend beyond the move-file flexion range or curl into the mat. */
export function contactFlexion(axis: Vec, down: Vec, gap: (degrees: number) => number | undefined) {
  if (!valid(axis) || !valid(down)) return unknown('Invalid hand direction');
  const sine = dot(unit(axis), unit(down));
  if (sine <= 0 || sine >= 1 - 1e-8) return unknown('No resolved downward approach');
  let lo = Math.max(-75, (-Math.asin(sine) * 180) / Math.PI),
    hi = 0;
  let top = gap(lo),
    bottom = gap(hi);
  if (top === undefined || bottom === undefined || !Number.isFinite(top) || !Number.isFinite(bottom))
    return unknown('Missing contact surface');
  if (top < 0 || bottom > 0) return unknown('No contact between extension limit and neutral');
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2,
      y = gap(mid);
    if (y === undefined || !Number.isFinite(y) || y > top + 1e-6 || y < bottom - 1e-6)
      return unknown('Invalid contact sweep');
    if (y >= 0) {
      lo = mid;
      top = y;
    } else {
      hi = mid;
      bottom = y;
    }
  }
  if (top > 1e-4) return unknown('Unresolved contact');
  return { status: 'ok', flexion: lo, gap: top } as const;
}

/** Plan after articulateWrist. Preserve hand world orientation and joint centres.
 * Reconstruct the elbow plane from the posed segments, then put all axial roll
 * on the forearm. The remaining hand rotation relative to bind is pure swing. */
export function planArmRoll(rig: Skeleton, side: 'l' | 'r') {
  const [a, b, c] = ['upperarm', 'lowerarm', 'hand'].map((n) => n + '_' + side);
  if (![a, b, c].every((n) => rig.has(n))) return unknown('Missing arm');
  const u0 = sub(rig.stood(b), rig.stood(a)),
    l0 = sub(rig.stood(c), rig.stood(b));
  const u = sub(rig.at(b), rig.at(a)),
    l = sub(rig.at(c), rig.at(b));
  if (![u0, l0, u, l].every(valid)) return unknown('Collapsed arm');
  const plane = (x: Vec, y: Vec) => cross(unit(x), unit(y));
  if ([plane(u0, l0), plane(u, l)].some((n) => length(n) < 1e-4)) return unknown('Unresolved elbow plane');
  const upper = times(frame(u, l), inverse(frame(u0, l0)));
  const base = times(arc(turn(upper, l0), l), upper);
  const hand = rig.turned(c);
  if (Math.abs(Math.hypot(...hand) - 1) > 1e-5) return unknown('Invalid hand frame');
  const [x, y, z, w] = times(hand, inverse(base));
  const axial = dot([x, y, z], unit(l));
  if (!Number.isFinite(axial + w) || Math.abs(w) < 1e-6) return unknown('Ambiguous arm roll');
  const roll = (Math.atan(axial / w) * 360) / Math.PI;
  const lower = times(about(l, roll), base);
  const swing = (2 * Math.acos(Math.min(1, Math.hypot(w, axial))) * 180) / Math.PI;
  // Conservative bake guard rails, not clinical limits. Swing is capped by the move-file wrist range.
  if (Math.abs(roll) > 90 || swing > 75 || dot(unit(u), unit(l)) < Math.cos((150 * Math.PI) / 180))
    return unknown('Arm outside bake limits');
  return { status: 'ok', roll, swing, upper, lower, hand } as const;
}
