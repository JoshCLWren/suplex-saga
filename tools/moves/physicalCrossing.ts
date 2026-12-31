/** Discrete proper edge/triangle crossings, not a volumetric or continuous collision proof. */
import { Ray, Triangle, Vector3 } from 'three';
import type { SkinSample } from '../../src/scenes/three/fromFile/measureRadii';
import type { Vec } from '../../src/data/moveFile/vec';

export interface SurfaceTriangle {
  mesh: string;
  vertices: readonly [Vec, Vec, Vec];
  /** Original mesh/triangle ordinal, plus optional per-vertex bone influences. */
  meshOrdinal?: number;
  triangleOrdinal?: number;
  influences?: readonly [SkinSample['influences'], SkinSample['influences'], SkinSample['influences']];
}
interface IndexedTriangle {
  triangle: SurfaceTriangle;
  min: Vec;
  max: Vec;
}
const CELL = 0.15;
const EPS = 1e-6;
function index(triangle: SurfaceTriangle): IndexedTriangle {
  const [a, b, c] = triangle.vertices;
  return {
    triangle,
    min: [Math.min(a[0], b[0], c[0]), Math.min(a[1], b[1], c[1]), Math.min(a[2], b[2], c[2])],
    max: [Math.max(a[0], b[0], c[0]), Math.max(a[1], b[1], c[1]), Math.max(a[2], b[2], c[2])],
  };
}
function* cells(t: IndexedTriangle) {
  for (let x = Math.floor(t.min[0] / CELL); x <= Math.floor(t.max[0] / CELL); x++)
    for (let y = Math.floor(t.min[1] / CELL); y <= Math.floor(t.max[1] / CELL); y++)
      for (let z = Math.floor(t.min[2] / CELL); z <= Math.floor(t.max[2] / CELL); z++) yield `${x},${y},${z}`;
}
function overlaps(a: IndexedTriangle, b: IndexedTriangle) {
  return a.min.every((v, i) => v <= b.max[i] + EPS && b.min[i] <= a.max[i] + EPS);
}
function edgeCrossings(edges: SurfaceTriangle, face: SurfaceTriangle): Vec | undefined {
  const [a, b, c] = face.vertices.map((p) => new Vector3(...p));
  const normal = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a));
  if (normal.lengthSq() < EPS * EPS) return;
  normal.normalize();
  for (let i = 0; i < 3; i++) {
    const start = new Vector3(...edges.vertices[i]),
      end = new Vector3(...edges.vertices[(i + 1) % 3]);
    // Exclude tangencies, endpoint contact and coplanar edges; only a proper crossing is a witness.
    const s = normal.dot(start.clone().sub(a)),
      e = normal.dot(end.clone().sub(a));
    if (!((s > EPS && e < -EPS) || (s < -EPS && e > EPS))) continue;
    const delta = end.clone().sub(start),
      length = delta.length();
    const hit = new Ray(start, delta.normalize()).intersectTriangle(a, b, c, false, new Vector3());
    if (hit && hit.distanceTo(start) < length - EPS) {
      const bary = Triangle.getBarycoord(hit, a, b, c, new Vector3());
      if (bary && Math.min(bary.x, bary.y, bary.z) > EPS) return [hit.x, hit.y, hit.z];
    }
  }
  return undefined;
}
export interface Crossing {
  firstMesh: string;
  secondMesh: string;
  point: Vec;
}
/** Spatial hash broadphase + proper noncoplanar segment/triangle witness. Early-exit first hit.
 * Shared cell candidates are deduplicated; no all-pairs scan, no inference of inside/volume. */
export function firstCrossing(
  first: readonly SurfaceTriangle[],
  second: readonly SurfaceTriangle[]
): Crossing | undefined {
  const map = new Map<string, IndexedTriangle[]>();
  for (const t of second) {
    const row = index(t);
    for (const cell of cells(row)) {
      let bin = map.get(cell);
      if (!bin) {
        bin = [];
        map.set(cell, bin);
      }
      bin.push(row);
    }
  }
  for (const t of first) {
    const row = index(t),
      candidates = new Set<IndexedTriangle>();
    for (const cell of cells(row)) for (const b of map.get(cell) ?? []) candidates.add(b);
    for (const b of candidates) {
      if (!overlaps(row, b)) continue;
      const point = edgeCrossings(t, b.triangle) ?? edgeCrossings(b.triangle, t);
      if (point) return { firstMesh: t.mesh, secondMesh: b.triangle.mesh, point };
    }
  }
  return undefined;
}
