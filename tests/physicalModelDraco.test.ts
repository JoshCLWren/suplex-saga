// #1016: the headless physical checker reads Draco source rigs in memory, with geometry, skins and joints intact.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { sourceQualityModel } from '../src/data/sourceQualityModels';
import { geometryGlb, parseGeometryGlb, physicalModel } from '../tools/moves/physicalModel';

interface Accessor {
  count: number;
  min?: number[];
  max?: number[];
}
interface Gltf {
  accessors: Accessor[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  skins: { joints: number[] }[];
  nodes: { name?: string }[];
}
function json(file: Buffer): Gltf {
  return JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as Gltf;
}
const file = (path: string) => readFileSync(path);
const archived = (id: string) => {
  const asset = sourceQualityModel(id);
  if (!asset) throw Error(`no model ${id}`);
  return asset.model;
};
const rigs: [string, () => string, boolean][] = [
  ['kojiro-sakamoto', () => archived('kojiro-sakamoto'), false],
  ['tane-whakatau', () => archived('tane-whakatau'), false],
  ['esteban-cienfuegos', () => archived('esteban-cienfuegos'), true],
  ['lazaro-echevarria', () => archived('lazaro-echevarria'), true],
];

function meshesOf(root: THREE.Object3D): THREE.SkinnedMesh[] {
  const out: THREE.SkinnedMesh[] = [];
  root.traverse((node) => node instanceof THREE.SkinnedMesh && out.push(node));
  return out;
}

async function proof(path: string, compressed: boolean) {
  const raw = file(path);
  const doc = json(raw);
  const uses = raw.includes('KHR_draco_mesh_compression');
  expect(uses).toBe(compressed);
  const root = await parseGeometryGlb(raw);
  const meshes = meshesOf(root);
  const wantVertices = doc.meshes.flatMap((m) => m.primitives).map((p) => doc.accessors[p.attributes.POSITION].count);
  const wantIndices = doc.meshes.flatMap((m) => m.primitives).map((p) => doc.accessors[p.indices].count);
  expect(meshes.flatMap((m) => m.geometry.getAttribute('position').count)).toEqual(wantVertices);
  expect(meshes.flatMap((m) => m.geometry.getIndex()?.count)).toEqual(wantIndices);
  const [skin] = doc.skins;
  for (const mesh of meshes) {
    expect(mesh.skeleton.bones).toHaveLength(skin.joints.length);
    expect(mesh.skeleton.bones.map((b) => b.name)).toEqual(skin.joints.map((j) => doc.nodes[j].name));
    const joints = mesh.geometry.getAttribute('skinIndex');
    const weights = mesh.geometry.getAttribute('skinWeight');
    expect(joints.count).toBe(mesh.geometry.getAttribute('position').count);
    expect(weights.count).toBe(joints.count);
    for (let i = 0; i < weights.count; i += 997) {
      const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i);
      expect(Math.abs(sum - 1)).toBeLessThan(0.02);
      for (const j of [joints.getX(i), joints.getY(i), joints.getZ(i), joints.getW(i)])
        expect(j).toBeLessThan(skin.joints.length);
    }
    const max = mesh.geometry.getAttribute('position').count;
    const index = mesh.geometry.getIndex()!;
    for (let i = 0; i < index.count; i += 1009) expect(index.getX(i)).toBeLessThan(max);
  }
  return { doc, meshes, root };
}

describe('headless Draco source rigs (#1016)', () => {
  it.each(rigs)('%s keeps its vertices, indices, skin and joints', async (_id, path, compressed) => {
    await proof(path(), compressed);
  });

  it('reads Darius (Draco) straight from the repository file', async () => {
    const { readdirSync } = await import('node:fs');
    const name = readdirSync('assets/3d/source-quality').find(
      (f) => f.startsWith('darius-mistry.') && f.endsWith('.glb')
    );
    expect(name).toBeDefined();
    await proof(`assets/3d/source-quality/${name}`, true);
  });

  it.each(rigs.filter((r) => r[2]))('%s positions stay inside the declared glTF bounds', async (_id, path) => {
    const raw = file(path());
    const doc = json(raw);
    const { meshes } = await proof(path(), true);
    const primitives = doc.meshes.flatMap((m) => m.primitives);
    meshes.forEach((mesh, i) => {
      const declared = doc.accessors[primitives[i].attributes.POSITION];
      mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox!;
      const slack = 0.01 * Math.max(...declared.max!.map((v, k) => v - declared.min![k]));
      declared.min!.forEach((v, k) => expect(Math.abs(box.min.getComponent(k) - v)).toBeLessThan(slack));
      declared.max!.forEach((v, k) => expect(Math.abs(box.max.getComponent(k) - v)).toBeLessThan(slack));
    });
  });

  it.each(rigs)('%s builds a physical model with a skeleton and measured size', async (id) => {
    const model = await physicalModel(id);
    expect(model.meshes.length).toBeGreaterThan(0);
    expect(model.skeleton).toBeDefined();
    expect(model.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(model.size).toBeDefined();
  });

  it('is deterministic for a Draco rig', async () => {
    const raw = file(archived('lazaro-echevarria'));
    const [a, b] = [await parseGeometryGlb(raw), await parseGeometryGlb(raw)];
    const [x, y] = [meshesOf(a)[0].geometry, meshesOf(b)[0].geometry];
    expect(Array.from(x.getAttribute('position').array)).toEqual(Array.from(y.getAttribute('position').array));
    expect(Array.from(x.getIndex()!.array)).toEqual(Array.from(y.getIndex()!.array));
    expect(Array.from(x.getAttribute('skinWeight').array)).toEqual(Array.from(y.getAttribute('skinWeight').array));
  });

  it('refuses Meshopt, external buffers and truncated input explicitly', () => {
    const raw = file(archived('kojiro-sakamoto'));
    const withJson = (edit: (doc: Record<string, unknown>) => void) => {
      const doc = JSON.parse(raw.subarray(20, 20 + raw.readUInt32LE(12)).toString('utf8')) as Record<string, unknown>;
      edit(doc);
      const text = Buffer.from(JSON.stringify(doc));
      const padded = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
      const rest = raw.subarray(20 + raw.readUInt32LE(12));
      const head = Buffer.alloc(20);
      raw.copy(head, 0, 0, 20);
      head.writeUInt32LE(padded.length, 12);
      const out = Buffer.concat([head, padded, rest]);
      out.writeUInt32LE(out.length, 8);
      return out;
    };
    expect(() => geometryGlb(withJson((d) => (d.extensionsUsed = ['EXT_meshopt_compression'])))).toThrow(/Meshopt/);
    expect(() => geometryGlb(withJson((d) => ((d.buffers as { uri?: string }[])[0].uri = 'x.bin')))).toThrow();
    expect(() => geometryGlb(raw.subarray(0, 10))).toThrow();
  });
});
