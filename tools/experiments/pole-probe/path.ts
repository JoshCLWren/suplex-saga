import {
  REACH_EPSILON,
  about,
  cross,
  dot,
  length,
  mix,
  scale,
  sub,
  turn,
  unit,
  type Vec,
} from '../../../src/data/moveFile/vec';

// Same projected pole cutoff as vec.bend(), in direction units, not reach metres.
export const POLE_CUTOFF = 1e-6;
export const transverse = (v: Vec, axis: Vec) => sub(v, scale(axis, dot(v, axis)));

/** For a fixed root and endpoint only. All three inputs share one rigid frame.
 * Winding is an author choice around root → goal, never inferred for a half turn. */
export function polePath(chord: Vec, from: Vec, to: Vec, winding?: -1 | 1) {
  const unknown = (reason: string) => ({ kind: 'unknown', reason }) as const;
  if (![chord, from, to].every((v) => v?.length === 3 && v.every(Number.isFinite)) || length(chord) < REACH_EPSILON)
    return unknown('Missing or degenerate input');
  const axis = unit(chord);
  const a = transverse(from, axis),
    b = transverse(to, axis);
  if (Math.min(length(a), length(b)) < POLE_CUTOFF) return unknown('Endpoint has no stable projected direction');
  const delta = sub(b, a);
  const nearest = dot(delta, delta) ? Math.min(1, Math.max(0, -dot(a, delta) / dot(delta, delta))) : 0;
  const minimum = length(mix(a, b, nearest));
  const hazard = minimum < POLE_CUTOFF;
  if (hazard && winding !== 1 && winding !== -1)
    return { ...unknown('Choose winding or author an intermediate key'), nearest, minimum };
  const signed = (Math.atan2(dot(axis, cross(a, b)), dot(a, b)) * 180) / Math.PI;
  const degrees = hazard && winding && signed * winding < 0 ? signed + 360 * winding : signed;
  return {
    kind: hazard ? 'arc' : 'linear',
    nearest,
    minimum,
    sample(share: number): Vec {
      if (!Number.isFinite(share) || share < 0 || share > 1) throw Error('Expected eased share in [0,1]');
      if (!hazard) return mix(from, to, share);
      if (share === 0) return from;
      if (share === 1) return to;
      return turn(about(axis, degrees * share), unit(a));
    },
  } as const;
}
