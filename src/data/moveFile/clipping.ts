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

/** Closest points on two segments (Ericson's clamped solver). Used to aim a separation nudge. */
export function segmentClosestPoints(a: Vec, b: Vec, c: Vec, d: Vec): { a: Vec; b: Vec } {
  const d1 = sub(b, a),
    d2 = sub(d, c),
    r = sub(a, c);
  const a1 = dot(d1, d1),
    e2 = dot(d2, d2),
    f = dot(d2, r);
  let s = 0,
    t = 0;
  if (a1 <= Number.EPSILON && e2 <= Number.EPSILON) {
    // both are points
  } else if (a1 <= Number.EPSILON) {
    t = clamp(f / e2);
  } else if (e2 <= Number.EPSILON) {
    t = 0;
    s = clamp(-dot(d1, r) / a1);
  } else {
    const c1 = dot(d1, r),
      b1 = dot(d1, d2),
      denom = a1 * e2 - b1 * b1;
    s = denom > Number.EPSILON ? clamp((b1 * f - c1 * e2) / denom) : 0;
    t = (b1 * s + f) / e2;
    if (t < 0) {
      t = 0;
      s = clamp(-c1 / a1);
    } else if (t > 1) {
      t = 1;
      s = clamp((b1 - c1) / a1);
    }
  }
  return { a: add(a, scale(d1, s)), b: add(c, scale(d2, t)) };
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

const SOLID_PARTS: ReadonlySet<Part> = new Set(['head', 'neck', 'chest', 'upper_back', 'belly', 'lower_back', 'hips']);
const COINCIDENT = 1e-9;

/** A horizontal direction across a capsule, so crossed bodies can be nudged apart. */
function horizontalNormal(start: Vec, end: Vec): Vec | undefined {
  const dx = end[0] - start[0],
    dz = end[2] - start[2],
    span = Math.hypot(dx, dz);
  return span > COINCIDENT ? [dz / span, 0, -dx / span] : undefined;
}

export interface BodySeparation {
  /** Horizontal world translation to add to the defender so the bodies touch without sinking. */
  delta: Vec;
  depthMetres: number;
  attackerPart: Part;
  defenderPart: Part;
}

/**
 * The sideways sink-into-each-other case only: the deepest cross-body overlap between solid parts
 * (torso/head) whose closest points run mostly horizontally. Vertically stacked pairs (a man held
 * overhead, a man down under the other) and gripping hands are left alone — their contact is the
 * pose itself, not an accident of the authored numbers.
 */
export function bodySeparation(shapes: readonly Capsule[], toleranceMetres = 0.02): BodySeparation | null {
  if (!Number.isFinite(toleranceMetres) || toleranceMetres < 0) throw new RangeError('Invalid clipping tolerance');
  let best: BodySeparation | null = null;
  for (const a of shapes) {
    if (a.who !== 'attacker' || !SOLID_PARTS.has(a.part)) continue;
    for (const b of shapes) {
      if (b.who !== 'defender' || !SOLID_PARTS.has(b.part)) continue;
      const points = segmentClosestPoints(a.start, a.end, b.start, b.end);
      let dir = sub(points.b, points.a);
      const dist = length(dir);
      const depth = a.radius + b.radius - dist;
      if (depth <= toleranceMetres) continue;
      let magnitude: number;
      if (dist <= COINCIDENT) {
        // Crossing or coincident capsules have no direction from their closest points. Leave a
        // vertical stack (one man above the other) alone; otherwise push across the defender axis.
        const mids = sub(add(b.start, b.end), add(a.start, a.end));
        if (Math.abs(mids[1]) > Math.hypot(mids[0], mids[2]) + COINCIDENT) continue;
        dir = horizontalNormal(b.start, b.end) ?? horizontalNormal(a.start, a.end) ?? [1, 0, 0];
        magnitude = Math.min(0.4, depth);
      } else {
        const horizontal = Math.hypot(dir[0], dir[2]);
        if (horizontal < 0.5 * dist) continue;
        dir = [dir[0] / horizontal, 0, dir[2] / horizontal];
        magnitude = Math.min(0.4, (depth * dist) / horizontal);
      }
      if (!best || depth > best.depthMetres)
        best = {
          delta: [dir[0] * magnitude, 0, dir[2] * magnitude],
          depthMetres: depth,
          attackerPart: a.part,
          defenderPart: b.part,
        };
    }
  }
  return best;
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
