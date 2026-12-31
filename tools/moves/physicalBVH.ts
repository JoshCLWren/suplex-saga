/** Offline discrete posed surface queries. No volumetric containment model or game imports. */
import { BufferAttribute, BufferGeometry, Line3, Matrix4, Triangle, Vector3 } from 'three';
import { MeshBVH, type HitPointInfo } from 'three-mesh-bvh';
import type { Vec } from '../../src/data/moveFile/vec';
import type { SurfaceTriangle } from './physicalCrossing';

export interface TriangleWitness {
  mesh: string;
  meshOrdinal?: number;
  triangleOrdinal?: number;
}
export const witness = (t: SurfaceTriangle): TriangleWitness => ({
  mesh: t.mesh,
  meshOrdinal: t.meshOrdinal,
  triangleOrdinal: t.triangleOrdinal,
});
const identity = new Matrix4();
const point = (v: Vector3): Vec => [v.x, v.y, v.z];
const onTriangle = (v: Vector3, t: SurfaceTriangle) => {
  const shape = new Triangle(
    new Vector3(...t.vertices[0]),
    new Vector3(...t.vertices[1]),
    new Vector3(...t.vertices[2])
  );
  return shape.closestPointToPoint(v, new Vector3()).distanceTo(v) <= 1e-5;
};
export const regionWeightThreshold = 0.55;
/** Strict whole-triangle region mask, not inferred from mesh name or a nearest vertex alone. */
export function triangleInRegion(t: SurfaceTriangle, bones: ReadonlySet<string>): boolean {
  return (
    !!t.influences &&
    t.influences.every(
      (vertex) =>
        vertex.reduce(
          (sum, i) => sum + (bones.has(i.bone) && Number.isFinite(i.weight) && i.weight > 0 ? i.weight : 0),
          0
        ) > regionWeightThreshold
    )
  );
}

class BvhGeometry extends BufferGeometry {
  boundsTree?: MeshBVH;
}
export interface SurfaceTree {
  triangles: readonly SurfaceTriangle[];
  geometry: BufferGeometry;
  bvh: MeshBVH;
}
export function surfaceTree(triangles: readonly SurfaceTriangle[]): SurfaceTree | undefined {
  if (!triangles.length) return;
  const positions = new Float64Array(triangles.length * 9);
  let i = 0;
  for (const t of triangles)
    for (const v of t.vertices) {
      if (!v.every(Number.isFinite)) throw Error('Nonfinite triangle');
      for (const x of v) positions[i++] = x;
    }
  const geometry = new BvhGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  // Keep source triangle indices stable for provenance. No source rig/index is mutated.
  const bvh = new MeshBVH(geometry, { indirect: true });
  geometry.boundsTree = bvh;
  geometry.computeBoundingBox();
  return { triangles, geometry, bvh };
}
export function distanceBetweenSurfaces(a: SurfaceTree | undefined, b: SurfaceTree | undefined) {
  if (!a || !b) return { kind: 'unknown' as const, reason: 'No triangles in one or both selected regions' };
  const x: HitPointInfo = { point: new Vector3(), distance: Infinity, faceIndex: -1 },
    y: HitPointInfo = { point: new Vector3(), distance: Infinity, faceIndex: -1 };
  const hit = a.bvh.closestPointToGeometry(b.geometry, identity, x, y);
  // closestPointToGeometry returns traversal offsets for indirect trees in 0.10.1.
  const first = x.faceIndex >= 0 ? a.triangles[a.bvh.resolveTriangleIndex(x.faceIndex)] : undefined,
    second = y.faceIndex >= 0 ? b.triangles[b.bvh.resolveTriangleIndex(y.faceIndex)] : undefined;
  if (
    !hit ||
    !Number.isFinite(x.distance) ||
    !first ||
    !second ||
    ![...point(x.point), ...point(y.point)].every(Number.isFinite) ||
    Math.abs(x.point.distanceTo(y.point) - x.distance) > 1e-5 ||
    !onTriangle(x.point, first) ||
    !onTriangle(y.point, second)
  )
    return { kind: 'unknown' as const, reason: 'No finite triangle separation witness' };
  return {
    kind: 'distance' as const,
    metres: x.distance,
    firstPoint: point(x.point),
    secondPoint: point(y.point),
    first: witness(first),
    second: witness(second),
  };
}
export interface SurfaceIntersection {
  first: TriangleWitness;
  second: TriangleWitness;
  intendedWindow?: string;
  point?: Vec;
}
/** Intersections may be tangencies or coplanar overlap, not proof of penetration or force.
 * A declared contact classifies only this part pair at this window; it never removes a triangle. */
export function surfaceIntersections(
  a: SurfaceTree | undefined,
  b: SurfaceTree | undefined,
  classify: (a: SurfaceTriangle, b: SurfaceTriangle) => string | undefined,
  maxPairs = 25000
) {
  let tested = 0,
    count = 0,
    matched = 0,
    stopped = false;
  let intended: SurfaceIntersection | undefined, other: SurfaceIntersection | undefined;
  if (!a || !b) return { coverage: 'missing' as const, tested, count, matched, intended, other };
  if (!Number.isSafeInteger(maxPairs) || maxPairs < 1) throw Error('Invalid triangle-pair budget');
  if (a.geometry.boundingBox && b.geometry.boundingBox && !a.geometry.boundingBox.intersectsBox(b.geometry.boundingBox))
    return { coverage: 'disjoint-bounds' as const, tested, count, matched, intended, other };
  const line = new Line3();
  a.bvh.bvhcast(b.bvh, identity, {
    intersectsTriangles(t1, t2, i, j) {
      if (tested >= maxPairs) {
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
      count++;
      const window = classify(first, second);
      if (window) matched++;
      // The library may return an unusable zero line for coplanarity. Only publish a verified common point.
      const mid = line.getCenter(new Vector3());
      const found: SurfaceIntersection = {
        first: witness(first),
        second: witness(second),
        intendedWindow: window,
        ...(mid.toArray().every(Number.isFinite) && t1.distanceToPoint(mid) <= 1e-5 && t2.distanceToPoint(mid) <= 1e-5
          ? { point: point(mid) }
          : {}),
      };
      if (window && !intended) intended = found;
      if (!window && !other) other = found;
      return false;
    },
  });
  return {
    coverage: stopped ? ('budget-exhausted' as const) : ('surface-queried' as const),
    tested,
    count,
    matched,
    intended,
    other,
  };
}
/** Per immutable posed sample/region only; never retain or reuse a tree across time/model/casting. */
export class SampleSurfaceCache {
  private regions = new Map<string, SurfaceTree | undefined>();
  constructor(private triangles: readonly SurfaceTriangle[]) {}
  all() {
    return this.region();
  }
  region(bones?: readonly string[]): SurfaceTree | undefined {
    const key = bones ? JSON.stringify([...new Set(bones)].sort()) : '*';
    if (!this.regions.has(key)) {
      const set = new Set(bones);
      this.regions.set(
        key,
        surfaceTree(bones ? this.triangles.filter((t) => triangleInRegion(t, set)) : this.triangles)
      );
    }
    return this.regions.get(key);
  }
  dispose() {
    for (const t of this.regions.values()) t?.geometry.dispose();
    this.regions.clear();
  }
}
