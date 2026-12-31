/** Articulation is local to the already aimed arm. No persistent solve state. */
import type { Man } from '../../../data/moveFile/body';
import { about, cross, dot, length, scale, sub, turn, unit, type Quat, type Vec } from '../../../data/moveFile/vec';
import type { Skeleton } from './skeleton';

type Hand = Man['rightHand'];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const CURL = { open: 0, grip: 45, fist: 82 };
export function fingerCurl(a: Hand, b: Hand, t: number): number {
  const value = (h: Hand) => (h.articulation?.curl === undefined ? CURL[h.shape] : h.articulation.curl * CURL.fist);
  return mix(value(a), value(b), t);
}

/** Measured from bind bones: a T-pose and an arms-at-sides rig have different palm normals. */
export function wristPalm(man: Skeleton, side: string): Vec {
  const h = 'hand_' + side,
    m = man.stood('middle_01_' + side);
  const axis = unit(sub(m, man.stood(h)));
  const flat = (v: Vec) => sub(v, scale(axis, dot(axis, v)));
  const thumb = 'thumb_01_' + side;
  // Reference rigs without thumb joints use forward as the radial side in neutral.
  let radial = flat(man.has(thumb) ? sub(man.stood(thumb), m) : [1, 0, 0]);
  if (length(radial) < 1e-7) radial = flat(Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]);
  const bindPalm = scale(unit(cross(radial, axis)), side === 'r' ? 1 : -1);
  return turn(man.turned(h), bindPalm);
}

export function articulateWrist(man: Skeleton, side: string, a: Hand, b: Hand, t: number, own: (v: Vec) => Vec): void {
  const hand = 'hand_' + side;
  const along = () => unit(sub(man.at('middle_01_' + side), man.at(hand)));
  const palm = () => wristPalm(man, side);
  const axis = along();
  const flat = (v: Vec) => sub(v, scale(axis, dot(axis, v)));
  const base = flat(palm());
  const twist = (h: Hand) => {
    if (!h.palm) return 0;
    const goal = flat(own([h.palm.forward, h.palm.up, h.palm.right]));
    return Math.atan2(dot(cross(base, goal), axis), dot(base, goal));
  };
  const start = twist(a),
    diff = twist(b) - start;
  man.turnBone(hand, about(axis, ((start + t * Math.atan2(Math.sin(diff), Math.cos(diff))) * 180) / Math.PI));
  const flex = mix(a.articulation?.flexion ?? 0, b.articulation?.flexion ?? 0, t);
  const deviation = mix(a.articulation?.deviation ?? 0, b.articulation?.deviation ?? 0, t);
  man.turnBone(hand, about(cross(along(), palm()), flex));
  const thumbward = scale(cross(along(), palm()), side === 'r' ? 1 : -1);
  man.turnBone(hand, about(cross(along(), thumbward), deviation));
}

/** Shortest-arc normalized interpolation; never mix angles in world Euler coordinates. */
export function blendTurn(a: Quat, b: Quat, t: number): Quat {
  const sign = a.reduce((sum, v, i) => sum + v * b[i], 0) < 0 ? -1 : 1;
  const q = (i: number) => a[i] * (1 - t) + sign * b[i] * t;
  const len = Math.hypot(q(0), q(1), q(2), q(3));
  return [q(0) / len, q(1) / len, q(2) / len, q(3) / len];
}
