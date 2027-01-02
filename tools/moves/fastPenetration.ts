/**
 * Fast inter-body penetration: the same reading as `measurePenetration` (same triangle pairs, same regions, same depth
 * and separation rule, same budget) over typed arrays with typed arrays per body. A body's triangles keep their
 * order between samples, so each sample only rewrites the positions and refits the tree (milliseconds) instead of
 * building objects and a new tree (hundreds of milliseconds). `tests/moveSolve.test.ts` pins it to the slow reading.
 */
import { BufferAttribute, BufferGeometry, Line3, Matrix4, Triangle, Vector3, type Mesh } from 'three';
import { MeshBVH, type HitPointInfo } from 'three-mesh-bvh';
import type { Role } from '../../src/data/moveFile/sample';
import type { Vec } from '../../src/data/moveFile/vec';
import { REGIONS, skinPositions, staticMesh, triangleRegions } from './fastSkin';
import {
  PENETRATION_PAIR_BUDGET,
  PENETRATION_TOLERANCE_M,
  type DeclaredContact,
  type PenetrationReading,
  type Region,
  type RegionPenetration,
  partRegions,
} from './penetration';

export class FastBody {
  readonly triangles: number;
  /** Triangle-soup positions, nine numbers a triangle, in mesh order. */
  readonly soup: Float64Array;
  readonly region: Uint8Array;
  private readonly geometry = new BufferGeometry();
  private bvh?: MeshBVH;
  private readonly meshes: Mesh[];
  private readonly scratch: Float64Array[];
  finite = true;
  constructor(meshes: readonly Mesh[]) {
    this.meshes = meshes.filter((m) => m.geometry.getAttribute('position'));
    let total = 0;
    for (const m of this.meshes) total += staticMesh(m).corners.length / 3;
    this.triangles = total;
    this.soup = new Float64Array(total * 9);
    this.region = new Uint8Array(total);
    let at = 0;
    for (const m of this.meshes) {
      const r = triangleRegions(m);
      this.region.set(r, at);
      at += r.length;
    }
    this.scratch = this.meshes.map((m) => new Float64Array(staticMesh(m).count * 3));
    this.geometry.setAttribute('position', new BufferAttribute(this.soup, 3));
  }
  /** Pose every mesh and rewrite the soup, then build the tree. */
  update(): void {
    this.finite = true;
    let at = 0;
    this.meshes.forEach((m, k) => {
      const w = this.scratch[k],
        { corners } = staticMesh(m);
      skinPositions(m, w);
      for (let i = 0; i < corners.length; i++) {
        const c = corners[i] * 3;
        this.soup[at++] = w[c];
        this.soup[at++] = w[c + 1];
        this.soup[at++] = w[c + 2];
      }
    });
    for (let i = 0; i < this.soup.length; i++)
      if (!Number.isFinite(this.soup[i])) {
        this.finite = false;
        return;
      }
    this.geometry.getAttribute('position').needsUpdate = true;
    // The tree is rebuilt, not refitted: three-mesh-bvh 0.10's indirect refit returned different pairs once the
    // pose moved far from the one the tree was built on (pinned by tests/moveSolve.test.ts).
    this.bvh = new MeshBVH(this.geometry, { indirect: true });
    this.geometry.computeBoundingBox();
  }
  get tree(): MeshBVH {
    return this.bvh!;
  }
  get box() {
    return this.geometry.boundingBox;
  }
  vertex(t: number, k: number, out: [number, number, number]): Vec {
    const i = t * 9 + k * 3;
    out[0] = this.soup[i];
    out[1] = this.soup[i + 1];
    out[2] = this.soup[i + 2];
    return out;
  }
  triangle(t: number, into: Triangle): Triangle {
    const s = this.soup,
      i = t * 9;
    into.a.set(s[i], s[i + 1], s[i + 2]);
    into.b.set(s[i + 3], s[i + 4], s[i + 5]);
    into.c.set(s[i + 6], s[i + 7], s[i + 8]);
    return into;
  }
}
const bodies = new WeakMap<readonly Mesh[], FastBody>();
/** The persistent body of a model's meshes (one per mesh list), ready for `update()`. */
export const bodyOf = (meshes: readonly Mesh[]): FastBody => {
  let b = bodies.get(meshes);
  if (!b) bodies.set(meshes, (b = new FastBody(meshes)));
  return b;
};

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const p = new Vector3();
/** Same rule as `insideDepth` in penetration.ts, on soup triangles. */
function inside(surface: FastBody, v: Vec, hit: HitPointInfo): { depth: number; exit: Vec } | undefined {
  const found = surface.tree.closestPointToPoint(p.set(v[0], v[1], v[2]), hit);
  if (!found || hit.faceIndex < 0) return undefined;
  const a: [number, number, number] = [0, 0, 0],
    b: [number, number, number] = [0, 0, 0],
    c: [number, number, number] = [0, 0, 0];
  surface.vertex(hit.faceIndex, 0, a);
  surface.vertex(hit.faceIndex, 1, b);
  surface.vertex(hit.faceIndex, 2, c);
  const n = cross(sub(b, a), sub(c, a)),
    at: Vec = [hit.point.x, hit.point.y, hit.point.z];
  return dot(sub(v, at), n) < 0 ? { depth: hit.distance, exit: sub(at, v) } : undefined;
}

/** Measure two updated bodies. Same result shape and rules as `measurePenetration`. */
export function measureFast(
  attacker: FastBody,
  defender: FastBody,
  declared: readonly DeclaredContact[],
  tolerance = PENETRATION_TOLERANCE_M,
  budget = PENETRATION_PAIR_BUDGET
): PenetrationReading {
  if (!attacker.finite || !defender.finite || !attacker.triangles || !defender.triangles)
    return { status: 'unknown', reason: 'No finite triangles for one or both models' };
  if (!attacker.box || !defender.box || !attacker.box.intersectsBox(defender.box))
    return { status: 'measured', tested: 0, regions: [] };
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
  const va: [number, number, number] = [0, 0, 0];
  attacker.tree.bvhcast(defender.tree, new Matrix4(), {
    intersectsTriangles(t1, t2, i, j) {
      if (tested >= budget) {
        stopped = true;
        return true;
      }
      tested++;
      if (!t1.intersectsTriangle(t2, line, true)) return false;
      const ia = attacker.region[i],
        ib = defender.region[j];
      const ra: Region | 'unskinned' = ia === 255 ? 'unskinned' : REGIONS[ia],
        rb: Region | 'unskinned' = ib === 255 ? 'unskinned' : REGIONS[ib];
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
      let depth = 0,
        separation: Vec | undefined;
      for (let k = 0; k < 3; k++) {
        const r = inside(defender, attacker.vertex(i, k, va), hit);
        if (r && r.depth > depth) ((depth = r.depth), (separation = r.exit));
      }
      for (let k = 0; k < 3; k++) {
        const r = inside(attacker, defender.vertex(j, k, va), hit);
        if (r && r.depth > depth) ((depth = r.depth), (separation = [-r.exit[0], -r.exit[1], -r.exit[2]]));
      }
      row.crossings++;
      if (depth > tolerance) row.penetrating++;
      if (depth >= row.depth) {
        row.depth = depth;
        if (separation) row.separation = separation;
        const a = attacker.vertex(i, 0, [0, 0, 0]),
          b = defender.vertex(j, 0, [0, 0, 0]);
        row.point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      }
      return false;
    },
  });
  const regions = [...found.values()].sort((x, y) => y.depth - x.depth);
  if (stopped)
    return {
      status: 'unknown',
      reason: 'Triangle-pair budget exhausted; the intersections found are a lower bound',
      partial: regions,
    };
  return { status: 'measured', tested, regions };
}
export type { Role };
