/**
 * Fast, exact linear-blend skinning for author-time checks. It computes what `SkinnedMesh.getVertexPosition(i)`
 * followed by `matrixWorld` computes (the same bone matrices and weights, in the same order), but over typed arrays:
 * the bind-space position is read once per mesh, the bone matrices once per sample, and nothing is allocated per vertex.
 * Everything that does not change between samples (weights, bone names, triangle regions) is cached per mesh.
 */
import { Matrix4, SkinnedMesh, type Mesh } from 'three';
import { boneRegion, type Region } from './penetration';

export interface StaticMesh {
  count: number;
  /** Bind-space positions (bindMatrix already applied) of skinned meshes, else the raw positions. */
  base: Float64Array;
  skinIndex?: Uint16Array;
  skinWeight?: Float32Array;
  /** Per vertex, the bone influences in the order the slow path reports them. Shared, read-only. */
  influences?: { bone: string; weight: number }[][];
  /** Triangle corner indices (three per triangle). */
  corners: Uint32Array;
}
const statics = new WeakMap<Mesh, StaticMesh>();

export function staticMesh(mesh: Mesh): StaticMesh {
  const seen = statics.get(mesh);
  if (seen) return seen;
  const position = mesh.geometry.getAttribute('position');
  const count = position.count;
  const base = new Float64Array(count * 3);
  const skinned = mesh instanceof SkinnedMesh;
  const index = skinned ? mesh.geometry.getAttribute('skinIndex') : undefined,
    weight = skinned ? mesh.geometry.getAttribute('skinWeight') : undefined;
  const usable = skinned && index && weight && index.count === count && weight.count === count;
  const out: StaticMesh = { count, base, corners: new Uint32Array(0) };
  if (usable) {
    out.skinIndex = new Uint16Array(count * 4);
    out.skinWeight = new Float32Array(count * 4);
    out.influences = [];
    const bones = (mesh as SkinnedMesh).skeleton.bones;
    for (let i = 0; i < count; i++) {
      const list: { bone: string; weight: number }[] = [];
      for (let j = 0; j < 4; j++) {
        const id = index.getComponent(i, j),
          w = weight.getComponent(i, j);
        out.skinIndex[i * 4 + j] = id;
        out.skinWeight[i * 4 + j] = w;
        const bone = bones[id];
        if (bone) list.push({ bone: bone.name, weight: w });
      }
      out.influences.push(list);
    }
  }
  const bind = usable ? (mesh as SkinnedMesh).bindMatrix.elements : undefined;
  for (let i = 0; i < count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    if (bind) {
      const w = 1 / (bind[3] * x + bind[7] * y + bind[11] * z + bind[15]);
      base[i * 3] = (bind[0] * x + bind[4] * y + bind[8] * z + bind[12]) * w;
      base[i * 3 + 1] = (bind[1] * x + bind[5] * y + bind[9] * z + bind[13]) * w;
      base[i * 3 + 2] = (bind[2] * x + bind[6] * y + bind[10] * z + bind[14]) * w;
    } else {
      base[i * 3] = x;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = z;
    }
  }
  const ids = mesh.geometry.index;
  const n = ids?.count ?? count;
  out.corners = new Uint32Array(n);
  for (let i = 0; i < n; i++) out.corners[i] = ids ? ids.getX(i) : i;
  statics.set(mesh, out);
  return out;
}

const bone = new Matrix4(),
  world = new Matrix4();
/** World positions of every vertex of a mesh at its current pose, written into `out` (3 numbers a vertex). Matches
 * `mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld)` to floating-point precision. */
export function skinPositions(mesh: Mesh, out: Float64Array): void {
  const s = staticMesh(mesh);
  mesh.updateWorldMatrix(true, false);
  if (mesh instanceof SkinnedMesh && s.skinIndex && s.skinWeight) {
    const bones = mesh.skeleton.bones,
      inverses = mesh.skeleton.boneInverses;
    // One matrix per bone this sample: bone.matrixWorld * boneInverse.
    const matrices = bones.map((b, i) => new Matrix4().multiplyMatrices(b.matrixWorld, inverses[i]).elements);
    world.multiplyMatrices(mesh.matrixWorld, mesh.bindMatrixInverse);
    const W = world.elements;
    const { base, skinIndex, skinWeight } = s;
    for (let i = 0; i < s.count; i++) {
      const x = base[i * 3],
        y = base[i * 3 + 1],
        z = base[i * 3 + 2];
      let ax = 0,
        ay = 0,
        az = 0;
      for (let j = 0; j < 4; j++) {
        const w = skinWeight[i * 4 + j];
        if (w === 0) continue;
        const m = matrices[skinIndex[i * 4 + j]];
        if (!m) continue;
        const d = 1 / (m[3] * x + m[7] * y + m[11] * z + m[15]);
        ax += w * d * (m[0] * x + m[4] * y + m[8] * z + m[12]);
        ay += w * d * (m[1] * x + m[5] * y + m[9] * z + m[13]);
        az += w * d * (m[2] * x + m[6] * y + m[10] * z + m[14]);
      }
      const d = 1 / (W[3] * ax + W[7] * ay + W[11] * az + W[15]);
      out[i * 3] = d * (W[0] * ax + W[4] * ay + W[8] * az + W[12]);
      out[i * 3 + 1] = d * (W[1] * ax + W[5] * ay + W[9] * az + W[13]);
      out[i * 3 + 2] = d * (W[2] * ax + W[6] * ay + W[10] * az + W[14]);
    }
    return;
  }
  bone.copy(mesh.matrixWorld);
  const e = bone.elements,
    b = s.base;
  for (let i = 0; i < s.count; i++) {
    const x = b[i * 3],
      y = b[i * 3 + 1],
      z = b[i * 3 + 2];
    const d = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    out[i * 3] = d * (e[0] * x + e[4] * y + e[8] * z + e[12]);
    out[i * 3 + 1] = d * (e[1] * x + e[5] * y + e[9] * z + e[13]);
    out[i * 3 + 2] = d * (e[2] * x + e[6] * y + e[10] * z + e[14]);
  }
}

/** The body region of each triangle of a mesh: the region carrying the most skin weight over its three vertices (the
 * same rule as `triangleRegion`). 255 means unskinned. Static, so computed once. */
export const REGIONS: Region[] = [];
const regionIds = new Map<Region, number>();
export const regionId = (r: Region): number => {
  let id = regionIds.get(r);
  if (id === undefined) ((id = REGIONS.length), REGIONS.push(r), regionIds.set(r, id));
  return id;
};
const triRegions = new WeakMap<Mesh, Uint8Array>();
export function triangleRegions(mesh: Mesh): Uint8Array {
  const seen = triRegions.get(mesh);
  if (seen) return seen;
  const s = staticMesh(mesh);
  const n = s.corners.length / 3,
    out = new Uint8Array(n).fill(255);
  if (s.influences) {
    const boneRegions = new Map<string, Region>();
    const regionOf = (b: string) => boneRegions.get(b) ?? (boneRegions.set(b, boneRegion(b)), boneRegions.get(b)!);
    for (let t = 0; t < n; t++) {
      const weight = new Map<Region, number>();
      for (let k = 0; k < 3; k++)
        for (const inf of s.influences[s.corners[t * 3 + k]])
          if (Number.isFinite(inf.weight) && inf.weight > 0)
            weight.set(regionOf(inf.bone), (weight.get(regionOf(inf.bone)) ?? 0) + inf.weight);
      let best: Region | undefined,
        most = 0;
      for (const [region, w] of weight) if (w > most) ((best = region), (most = w));
      if (best) out[t] = regionId(best);
    }
  }
  triRegions.set(mesh, out);
  return out;
}
