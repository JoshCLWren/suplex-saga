/** Capsule surfaces, in world metres. Pure: no model, scene, filesystem or mutable pose. */
import type { BODY_POINTS } from './body';
import type { Role } from './sample';
import { add, dot, length, scale, sub, type Vec } from './vec';

export type Part = (typeof BODY_POINTS)[number];
export interface Capsule {
  who: Role;
  part: Part;
  start: Vec;
  end: Vec;
  radius: number;
}
export interface Overlap {
  pose: string;
  inside: { who: Role; part: Part };
  other: { who: Role; part: Part };
  depthMetres: number;
}

const clamp = (x: number) => Math.max(0, Math.min(1, x));
function pointSegment(p: Vec, a: Vec, b: Vec): number {
  const d = sub(b, a);
  const den = dot(d, d);
  const t = den === 0 ? 0 : clamp(dot(sub(p, a), d) / den);
  return length(sub(p, add(a, scale(d, t))));
}

/** Squared axes may vanish (a sphere); parallel and disjoint segments use endpoint projections. */
export function segmentDistance(a: Vec, b: Vec, c: Vec, d: Vec): number {
  const u = sub(b, a),
    v = sub(d, c),
    w = sub(a, c);
  const uu = dot(u, u),
    vv = dot(v, v),
    uv = dot(u, v);
  const uw = dot(u, w),
    vw = dot(v, w),
    den = uu * vv - uv * uv;
  if (den > Number.EPSILON * uu * vv) {
    const s = (uv * vw - vv * uw) / den,
      t = (uu * vw - uv * uw) / den;
    if (s >= 0 && s <= 1 && t >= 0 && t <= 1) return length(sub(add(w, scale(u, s)), scale(v, t)));
  }
  return Math.min(pointSegment(a, c, d), pointSegment(b, c, d), pointSegment(c, a, b), pointSegment(d, a, b));
}

// The proxy envelopes meet at a joint. Do not report that normal seam as self clipping.
// Shoulder and hip attachment bones aren't on the torso centreline, hence explicit neighbours.
function jointSeam(a: Part, b: Part): boolean {
  const pair = (x: Part, y: Part) => (a === x && b === y) || (a === y && b === x);
  if (a === b || pair('head', 'neck') || pair('neck', 'chest') || pair('chest', 'belly') || pair('belly', 'hips'))
    return true;
  for (const side of ['left', 'right'] as const) {
    if (
      pair('chest', `${side}_upper_arm`) ||
      pair('hips', `${side}_thigh`) ||
      pair('belly', `${side}_thigh`) ||
      pair(`${side}_upper_arm`, `${side}_forearm`) ||
      pair(`${side}_forearm`, `${side}_hand`) ||
      pair(`${side}_thigh`, `${side}_shin`) ||
      pair(`${side}_shin`, `${side}_foot`)
    )
      return true;
  }
  return false;
}

/** Rest envelopes can intersect within a single model without its skin intersecting. Record
 * only same-wrestler pairs, even though both freshly cloned models share the origin. */
export function bindSelfOverlaps(shapes: readonly Capsule[]): ReadonlyMap<string, number> {
  return new Map(
    clippingWarnings('bind', shapes, 0)
      .filter((w) => w.inside.who === w.other.who)
      .map((w) => [selfKey(w.inside.who, w.inside.part, w.other.part), w.depthMetres])
  );
}
function selfKey(who: Role, a: Part, b: Part) {
  return who + ':' + (a < b ? a + ':' + b : b + ':' + a);
}

/** Cross-body and non-neighbour self overlaps. A contact allows touch, not arbitrary penetration.
 * Default tolerance is 2 cm because the capsule envelope approximates the skin. */
export function clippingWarnings(
  pose: string,
  shapes: readonly Capsule[],
  toleranceMetres = 0.02,
  bind?: ReadonlyMap<string, number>
): Overlap[] {
  if (!Number.isFinite(toleranceMetres) || toleranceMetres < 0) throw new RangeError('Invalid clipping tolerance');
  const rows: Overlap[] = [];
  for (let i = 0; i < shapes.length; i++) {
    const a = shapes[i];
    for (let j = i + 1; j < shapes.length; j++) {
      const b = shapes[j];
      if (a.who === b.who && jointSeam(a.part, b.part)) continue;
      const baseline = a.who === b.who ? (bind?.get(selfKey(a.who, a.part, b.part)) ?? 0) : 0;
      const depthMetres = a.radius + b.radius - segmentDistance(a.start, a.end, b.start, b.end) - baseline;
      if (depthMetres <= toleranceMetres + 1e-9) continue;
      const [part, other] = a.radius <= b.radius ? [a, b] : [b, a];
      rows.push({
        pose,
        inside: { who: part.who, part: part.part },
        other: { who: other.who, part: other.part },
        depthMetres,
      });
    }
  }
  return rows.sort((a, b) => b.depthMetres - a.depthMetres);
}

export function describeOverlap(row: Overlap): string {
  const name = (p: Overlap['inside']) => `${p.who}'s ${p.part.replaceAll('_', ' ')}`;
  return `at ${row.pose}, ${name(row.inside)} is ${Math.round(row.depthMetres * 100)} cm inside ${name(row.other)}`;
}

/** Unique body parts to paint red, with their deepest overlap at the current pose. */
export interface ClippingPart {
  role: Role;
  id: Part;
  depthMetres: number;
}
export function clippingParts(warnings: readonly Overlap[]): ClippingPart[] {
  const parts = new Map<string, ClippingPart>();
  for (const warning of warnings)
    for (const p of [warning.inside, warning.other]) {
      const key = p.who + ':' + p.part;
      const previous = parts.get(key);
      if (!previous || previous.depthMetres < warning.depthMetres) {
        parts.set(key, { role: p.who, id: p.part, depthMetres: warning.depthMetres });
      }
    }
  return [...parts.values()].sort((a, b) => a.role.localeCompare(b.role) || a.id.localeCompare(b.id));
}
