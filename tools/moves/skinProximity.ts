/** Offline authoring diagnostic: distances between sampled posed skin vertices, not triangle collisions. */
import { type SkinnedMesh, Vector3 } from 'three';
import type { Result } from '../../src/data/moveFile/move';
import type { Role } from '../../src/data/moveFile/sample';
import { dot, sub, type Vec } from '../../src/data/moveFile/vec';
import { meshSamples, type SkinSample } from '../../src/scenes/three/fromFile/measureRadii';

/** Use an explicit region: e.g. upper chest/neck is spine_02, spine_03, neck_01.
 * Do not silently include the whole model or substitute a reference capsule. */
export interface SkinRegion {
  role: Role;
  model: string;
  part: string;
  bones: readonly string[];
}
export interface RegionSamples {
  region: SkinRegion;
  points: readonly Vec[];
}
export interface ContactMoment {
  move: string;
  outcome: Result['id'];
  pose: string;
  seconds: number;
}
interface RegionCoverage {
  region: SkinRegion;
  distinctVertices: number;
}
interface Evidence {
  moment: ContactMoment;
  first: RegionCoverage;
  second: RegionCoverage;
  minimumWeightExclusive: number;
  minimumDistinctVertices: number;
}
export type SkinProximity = Evidence &
  (
    | { kind: 'sampled'; distanceMetres: number; firstPoint: Vec; secondPoint: Vec }
    | { kind: 'unknown'; reason: 'insufficient_region_samples' }
  );

const MIN_WEIGHT = 0.55;
const MIN_VERTICES = 8;
const finite = (v: Vec) => v.every(Number.isFinite);
const pointOrder = (a: Vec, b: Vec) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** Pure selection of distinct world points whose combined requested bone influence exceeds 0.55.
 * Deduplicates exact seam positions; sparse, missing and low-weight regions remain unknown. */
export function selectSkinRegion(region: SkinRegion, vertices: Iterable<SkinSample>): RegionSamples {
  const distinct = new Map<string, Vec>();
  const bones = new Set(region.bones);
  for (const { position, influences } of vertices) {
    if (!finite(position)) continue;
    const weight = influences.reduce(
      (sum, x) => sum + (bones.has(x.bone) && Number.isFinite(x.weight) && x.weight > 0 ? x.weight : 0),
      0
    );
    if (weight > MIN_WEIGHT) distinct.set(position.join(','), position);
  }
  return { region, points: [...distinct.values()] };
}

/** Actual Three skinned vertices: pass only relevant visible body meshes, excluding hair/gear/props
 * where possible. Call after posing and updating world matrices, in a shared metre-scale world.
 * No mutation, WebGL or game-loop integration. */
export function samplePosedRegion(region: SkinRegion, meshes: readonly SkinnedMesh[]): RegionSamples {
  function* samples(): Generator<SkinSample> {
    for (const mesh of meshes) yield* meshSamples(mesh, () => new Vector3());
  }
  return selectSkinRegion(region, samples());
}

type Axis = 0 | 1 | 2;
interface Tree {
  point: Vec;
  axis: Axis;
  left?: Tree;
  right?: Tree;
}
function build(points: Vec[], axis: Axis = 0): Tree | undefined {
  if (points.length === 0) return undefined;
  points.sort((a, b) => a[axis] - b[axis] || pointOrder(a, b));
  const middle = Math.floor(points.length / 2);
  const next = axis === 0 ? 1 : axis === 1 ? 2 : 0;
  return {
    axis,
    point: points[middle],
    left: build(points.slice(0, middle), next),
    right: build(points.slice(middle + 1), next),
  };
}
interface Pair {
  first: Vec;
  second: Vec;
  squared: number;
}
/** Canonical unordered tie-break, so reversing roles preserves the chosen geometric pair. */
function pairOrder(a: Pair, b: Pair): number {
  const [a0, a1] = pointOrder(a.first, a.second) <= 0 ? [a.first, a.second] : [a.second, a.first];
  const [b0, b1] = pointOrder(b.first, b.second) <= 0 ? [b.first, b.second] : [b.second, b.first];
  return pointOrder(a0, b0) || pointOrder(a1, b1) || pointOrder(a.first, b.first);
}
function closest(point: Vec, tree: Tree | undefined, best: Pair): Pair {
  if (!tree) return best;
  const offset = sub(point, tree.point);
  const candidate = { first: point, second: tree.point, squared: dot(offset, offset) };
  if (candidate.squared < best.squared || (candidate.squared === best.squared && pairOrder(candidate, best) < 0))
    best = candidate;
  const side = offset[tree.axis];
  best = closest(point, side <= 0 ? tree.left : tree.right, best);
  // A branch is ruled out only by a lower bound in the split axis, never by a fixed contact radius.
  if (side * side <= best.squared) best = closest(point, side <= 0 ? tree.right : tree.left, best);
  return best;
}
function distinctPoints(points: readonly Vec[]): Vec[] {
  return [...new Map(points.filter(finite).map((point) => [point.join(','), point])).values()];
}

/** Exact nearest pair among the selected discrete points (not nearest triangle distance).
 * Nonzero is only sampled separation; zero can be a coincident vertex. Neither proves
 * separation, clipping or a physically correct strike. A balanced spatial tree avoids
 * scanning every pair in typical high-density body meshes. */
export function skinProximity(moment: ContactMoment, first: RegionSamples, second: RegionSamples): SkinProximity {
  const a = distinctPoints(first.points),
    b = distinctPoints(second.points);
  const evidence: Evidence = {
    moment,
    first: { region: first.region, distinctVertices: a.length },
    second: { region: second.region, distinctVertices: b.length },
    minimumWeightExclusive: MIN_WEIGHT,
    minimumDistinctVertices: MIN_VERTICES,
  };
  if (a.length < MIN_VERTICES || b.length < MIN_VERTICES)
    return { ...evidence, kind: 'unknown', reason: 'insufficient_region_samples' };
  const tree = build(b);
  const initial = sub(a[0], b[0]);
  let best: Pair = { first: a[0], second: b[0], squared: dot(initial, initial) };
  for (const point of a) best = closest(point, tree, best);
  return {
    ...evidence,
    kind: 'sampled',
    distanceMetres: Math.sqrt(best.squared),
    firstPoint: best.first,
    secondPoint: best.second,
  };
}
