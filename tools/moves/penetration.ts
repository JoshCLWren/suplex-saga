/**
 * Inter-actor mesh intersection by body region, with a crossing depth, at one posed sample (#1055 review).
 * Every intersecting triangle pair of the two visible meshes is found with the existing surface BVH. Each pair is
 * filed under the body regions of its two triangles (dominant skin bone) and marked declared only when the move
 * names that region pair as a contact at this time. A declared contact is shown apart from an unintended crossing,
 * but it never excuses penetration: depth past the tolerance fails either way, as the owner ruled on #1055.
 * Author-time and advisory by itself; the gate decides what blocks.
 */
import { Line3, Matrix4, Vector3 } from 'three';
import type { HitPointInfo } from 'three-mesh-bvh';
import type { Role } from '../../src/data/moveFile/sample';
import type { Part } from '../../src/data/moveFile/clipping';
import type { Vec } from '../../src/data/moveFile/vec';
import { SampleSurfaceCache } from './physicalBVH';
import type { SurfaceTriangle } from './physicalCrossing';
import type { GeometrySample } from './physicalRegions';

/** Crossing depth past which two surfaces count as penetrating rather than touching, in metres. New and specific to
 * this check (no existing tolerance is touched): 5 mm, about the noise of two skinned surfaces resting on each other.
 * Advisory threshold, not an anatomical limit. */
export const PENETRATION_TOLERANCE_M = 0.005;
/** Most candidate triangle pairs tested per sample before the answer is unknown. The most two heavily overlapping models
 * needed was about 450,000 (the rejected Camel Clutch hold), which takes under a second; this leaves four times that; exhausting this says the evidence is incomplete, never that the poses are clean. */
export const PENETRATION_PAIR_BUDGET = 2000000;

export type Region =
  | 'head'
  | 'neck'
  | 'torso'
  | 'hips'
  | 'left_upper_arm'
  | 'right_upper_arm'
  | 'left_forearm'
  | 'right_forearm'
  | 'left_hand'
  | 'right_hand'
  | 'left_thigh'
  | 'right_thigh'
  | 'left_shin'
  | 'right_shin'
  | 'left_foot'
  | 'right_foot'
  | 'other';

const side = (bone: string) =>
  /(_l|\.l|left)$/i.test(bone) ? 'left' : /(_r|\.r|right)$/i.test(bone) ? 'right' : undefined;
/** The body region a skin bone belongs to. Unrecognised bones are `other`, reported and never dropped. */
export function boneRegion(bone: string): Region {
  const b = bone.toLowerCase(),
    s = side(bone);
  const starts = (...names: string[]) => names.some((n) => b.startsWith(n));
  if (starts('head')) return 'head';
  if (starts('neck')) return 'neck';
  if (starts('spine', 'clavicle', 'chest')) return 'torso';
  if (starts('pelvis')) return 'hips';
  const limb = (name: string): Region => (s ? (`${s}_${name}` as Region) : 'other');
  if (starts('upperarm')) return limb('upper_arm');
  if (starts('lowerarm')) return limb('forearm');
  if (starts('hand', 'thumb', 'index', 'middle', 'ring', 'pinky')) return limb('hand');
  if (starts('thigh')) return limb('thigh');
  if (starts('calf')) return limb('shin');
  if (starts('foot', 'ball', 'toe')) return limb('foot');
  return 'other';
}
/** The region(s) a move's named contact part covers. */
export function partRegions(part: Part): Region[] {
  const left = part.startsWith('left_'),
    right = part.startsWith('right_');
  const limb = (name: string): Region[] =>
    left ? [`left_${name}` as Region] : right ? [`right_${name}` as Region] : [];
  if (part === 'head') return ['head'];
  if (part === 'neck') return ['neck'];
  if (['chest', 'upper_back', 'belly', 'lower_back'].includes(part)) return ['torso'];
  if (part === 'hips') return ['hips'];
  if (part.endsWith('_shoulder')) return [...limb('upper_arm'), 'torso'];
  if (part.endsWith('_upper_arm')) return limb('upper_arm');
  if (part.endsWith('_elbow') || part.endsWith('_forearm')) return limb('forearm');
  if (part.endsWith('_wrist') || part.endsWith('_hand')) return limb('hand');
  if (part.endsWith('_thigh')) return limb('thigh');
  if (part.endsWith('_knee') || part.endsWith('_shin')) return limb('shin');
  if (part.endsWith('_ankle') || part.endsWith('_foot')) return limb('foot');
  return [];
}
/** Whole-triangle region: the bone region carrying the most skin weight over its three vertices. */
export function triangleRegion(t: SurfaceTriangle): Region | undefined {
  if (!t.influences) return undefined;
  const weight = new Map<Region, number>();
  for (const vertex of t.influences)
    for (const i of vertex)
      if (Number.isFinite(i.weight) && i.weight > 0)
        weight.set(boneRegion(i.bone), (weight.get(boneRegion(i.bone)) ?? 0) + i.weight);
  let best: Region | undefined,
    most = 0;
  for (const [region, w] of weight)
    if (w > most) {
      best = region;
      most = w;
    }
  return best;
}

/** A contact the move declares between two bodies at this time. */
export interface DeclaredContact {
  id: string;
  role: Role;
  part: Part;
  otherRole: Role;
  otherPart: Part;
}
export interface RegionPenetration {
  /** The attacker's region and the defender's region. */
  attacker: Region | 'unskinned';
  defender: Region | 'unskinned';
  /** Declared contact ids covering this region pair now; empty for an unintended crossing. */
  declared: string[];
  /** Crossing triangle pairs, and the part of them deeper than the tolerance. */
  crossings: number;
  penetrating: number;
  /** Deepest crossing in metres and where it is. */
  depth: number;
  point?: Vec;
  /** Vector that moves the attacker's mesh out of the deepest crossing (its length is the depth). */
  separation?: Vec;
}
export type PenetrationReading =
  | { status: 'measured'; tested: number; regions: RegionPenetration[] }
  /** `partial`: what was found before the evidence ran out. A lower bound: it may fail a move, never clear one. */
  | { status: 'unknown'; reason: string; partial?: RegionPenetration[] };

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
type Surface = NonNullable<ReturnType<SampleSurfaceCache['all']>>;
/** How far a point is inside a closed surface: the distance to its nearest triangle when the point lies behind that
 * triangle's outward (counter-clockwise) face, else 0. Nearest-face sign is exact away from sharp edges and can read
 * 0 for a point just inside one; it never reports depth for a point outside. The `faceIndex` of a
 * closestPointToPoint hit is already the source triangle; only closestPointToGeometry returns traversal offsets
 * that resolveTriangleIndex maps (checked by the synthetic-box tests). */
function insideDepth(surface: Surface, v: Vec, hit: HitPointInfo): { depth: number; exit: Vec } | undefined {
  const found = surface.bvh.closestPointToPoint(new Vector3(...v), hit);
  const tri = found && hit.faceIndex >= 0 ? surface.triangles[hit.faceIndex] : undefined;
  if (!tri) return undefined;
  const [a, b, c] = tri.vertices,
    n = cross(sub(b, a), sub(c, a)),
    out = sub([hit.point.x, hit.point.y, hit.point.z], v);
  return dot(sub(v, [hit.point.x, hit.point.y, hit.point.z]), n) < 0 ? { depth: hit.distance, exit: out } : undefined;
}
/** Deepest vertex of either triangle that sits inside the other actor's mesh, in metres (a lower bound of the
 * interpenetration: a crossing with no vertex inside reads 0 and is still counted as a crossing). `separation` is
 * the shortest vector that would take that vertex out, expressed as a move of the attacker's mesh. */
function crossingDepth(
  first: SurfaceTriangle,
  second: SurfaceTriangle,
  a: Surface,
  b: Surface,
  hit: HitPointInfo
): { depth: number; separation?: Vec } {
  let depth = 0,
    separation: Vec | undefined;
  for (const v of first.vertices) {
    const r = insideDepth(b, v, hit);
    if (r && r.depth > depth) ((depth = r.depth), (separation = r.exit));
  }
  for (const v of second.vertices) {
    const r = insideDepth(a, v, hit);
    if (r && r.depth > depth) ((depth = r.depth), (separation = [-r.exit[0], -r.exit[1], -r.exit[2]]));
  }
  return { depth, ...(separation ? { separation } : {}) };
}

export function measurePenetration(
  geom: Record<Role, GeometrySample>,
  declared: readonly DeclaredContact[],
  tolerance = PENETRATION_TOLERANCE_M,
  budget = PENETRATION_PAIR_BUDGET
): PenetrationReading {
  if (geom.attacker.missingMeshes || geom.defender.missingMeshes)
    return { status: 'unknown', reason: 'Incomplete visible geometry for one or both models' };
  const cache = {
    attacker: new SampleSurfaceCache(geom.attacker.triangles),
    defender: new SampleSurfaceCache(geom.defender.triangles),
  };
  try {
    const a = cache.attacker.all(),
      b = cache.defender.all();
    if (!a || !b) return { status: 'unknown', reason: 'No finite triangles for one or both models' };
    if (
      a.geometry.boundingBox &&
      b.geometry.boundingBox &&
      !a.geometry.boundingBox.intersectsBox(b.geometry.boundingBox)
    )
      return { status: 'measured', tested: 0, regions: [] };
    // Declared region pairs, keyed attacker|defender.
    const intended = new Map<string, string[]>();
    for (const c of declared) {
      const [mine, theirs] = c.role === 'attacker' ? [c.part, c.otherPart] : [c.otherPart, c.part];
      for (const ra of partRegions(mine))
        for (const rb of partRegions(theirs)) {
          const key = `${ra}|${rb}`;
          intended.set(key, [...(intended.get(key) ?? []), c.id]);
        }
    }
    const found = new Map<string, RegionPenetration>();
    let tested = 0,
      stopped = false;
    const line = new Line3(),
      hit: HitPointInfo = { point: new Vector3(), distance: Infinity, faceIndex: -1 };
    a.bvh.bvhcast(b.bvh, new Matrix4(), {
      intersectsTriangles(t1, t2, i, j) {
        if (tested >= budget) {
          stopped = true;
          return true;
        }
        tested++;
        if (!t1.intersectsTriangle(t2, line, true)) return false;
        const first = a.triangles[i],
          second = b.triangles[j];
        if (!first || !second) {
          stopped = true;
          return true;
        }
        const ra = triangleRegion(first) ?? 'unskinned',
          rb = triangleRegion(second) ?? 'unskinned';
        const key = `${ra}|${rb}`;
        const row =
          found.get(key) ??
          ({
            attacker: ra,
            defender: rb,
            declared: intended.get(key) ?? [],
            crossings: 0,
            penetrating: 0,
            depth: 0,
          } as RegionPenetration);
        found.set(key, row);
        const { depth, separation } = crossingDepth(first, second, a, b, hit);
        row.crossings++;
        if (depth > tolerance) row.penetrating++;
        if (depth >= row.depth) {
          row.depth = depth;
          if (separation) row.separation = separation;
          const mid = new Vector3(...first.vertices[0]).add(new Vector3(...second.vertices[0])).multiplyScalar(0.5);
          row.point = [mid.x, mid.y, mid.z];
        }
        return false;
      },
    });
    if (stopped)
      return {
        status: 'unknown',
        reason: 'Triangle-pair budget exhausted; the intersections found are a lower bound',
        partial: [...found.values()].sort((x, y) => y.depth - x.depth),
      };
    return { status: 'measured', tested, regions: [...found.values()].sort((x, y) => y.depth - x.depth) };
  } finally {
    cache.attacker.dispose();
    cache.defender.dispose();
  }
}
