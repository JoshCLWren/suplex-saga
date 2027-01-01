import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { readMove } from '../src/data/moveFile/check';
import { physicalTimes, floorFinding, physicalScan, defaults } from '../tools/moves/physicalCheck';
import { geometryGlb, physicalModel } from '../tools/moves/physicalModel';
import { firstCrossing, type SurfaceTriangle } from '../tools/moves/physicalCrossing';

const moment = { move: 'test', outcome: 'hit' as const, pose: 'impact', seconds: 0.25 };
test('floor evidence fails actual measured below-floor vertex and is unknown on missing geometry', () => {
  expect(floorFinding(moment, 'attacker', [0, -0.08, 0], 0, 0.03)).toMatchObject({
    status: 'fail',
    metres: 0.08,
    point: [0, -0.08, 0],
  });
  expect(floorFinding(moment, 'attacker', [0, 0.014, 0], 0, 0.03)).toMatchObject({ status: 'pass', metres: 0 });
  expect(floorFinding(moment, 'attacker', [0, 0.014, 0], 1, 0.03)).toMatchObject({ status: 'unknown' });
  expect(floorFinding(moment, 'attacker', undefined, 0, 0.03)).toMatchObject({ status: 'unknown' });
});
test('sampling always includes each key and never exceeds selected interval; named focus is exact', () => {
  const read = readMove(JSON.parse(readFileSync('moves/iron_forearm.json', 'utf8')));
  if (!read.ok) throw Error(read.problems.join(';'));
  const hit = read.move.results.find((r) => r.id === 'hit');
  if (!hit) throw Error('Missing hit');
  const samples = [...physicalTimes(hit, 15)];
  for (const p of hit.poses) expect(samples).toContainEqual({ seconds: p.seconds, pose: p.id });
  for (let i = 1; i < samples.length; i++)
    expect(samples[i].seconds - samples[i - 1].seconds).toBeLessThanOrEqual(1 / 15 + 1e-8);
  const impact = hit.poses.find((p) => p.id === hit.impact?.pose);
  if (!impact) throw Error('Missing impact');
  expect([...physicalTimes(hit, 15, impact.id)]).toEqual([{ seconds: impact.seconds, pose: impact.id }]);
});
test('triangle witness finds proper crossing, not merely near or coplanar surface', () => {
  const flat: SurfaceTriangle = {
    mesh: 'A',
    vertices: [
      [-1, 0, -1],
      [1, 0, -1],
      [0, 0, 1],
    ],
  };
  const through: SurfaceTriangle = {
    mesh: 'B',
    vertices: [
      [0, -1, 0],
      [0, 1, 0],
      [0.5, 1, 0],
    ],
  };
  const offset: SurfaceTriangle = {
    mesh: 'C',
    vertices: [
      [4, -1, 0],
      [4, 1, 0],
      [4.5, 1, 0],
    ],
  };
  const coplanar: SurfaceTriangle = {
    mesh: 'D',
    vertices: [
      [-0.5, 0, -0.5],
      [0.5, 0, -0.5],
      [0, 0, 0.5],
    ],
  };
  expect(firstCrossing([flat], [through])).toMatchObject({ firstMesh: 'A', secondMesh: 'B' });
  expect(firstCrossing([through], [flat])).toMatchObject({ firstMesh: 'B', secondMesh: 'A' });
  expect(firstCrossing([flat], [offset])).toBeUndefined();
  expect(firstCrossing([flat], [coplanar])).toBeUndefined();
});
test('headless GLB preserves the binary payload while removing texture references; compressed geometry is explicit unsupported', () => {
  const make = (doc: object) => {
    const raw = JSON.stringify(doc);
    const body = Buffer.from(raw + ' '.repeat((4 - (Buffer.byteLength(raw) % 4)) % 4)),
      data = Buffer.from([8, 0, 0, 0, 0x42, 0x49, 0x4e, 0, 1, 2, 3, 4, 5, 6, 7, 8]);
    const head = Buffer.alloc(20);
    head.writeUInt32LE(0x46546c67);
    head.writeUInt32LE(2, 4);
    head.writeUInt32LE(20 + body.length + data.length, 8);
    head.writeUInt32LE(body.length, 12);
    head.writeUInt32LE(0x4e4f534a, 16);
    return { glb: Buffer.concat([head, body, data]), data };
  };
  const original = make({
    asset: { version: '2.0' },
    materials: [
      { normalTexture: { index: 0 }, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0.4 } },
    ],
    images: [{}],
    textures: [{}],
    accessors: [{ count: 2 }],
  });
  const result = Buffer.from(geometryGlb(original.glb));
  const len = result.readUInt32LE(12);
  const doc = JSON.parse(result.subarray(20, 20 + len).toString());
  expect(doc).toEqual({
    asset: { version: '2.0' },
    materials: [{ pbrMetallicRoughness: { metallicFactor: 0.4 } }],
    accessors: [{ count: 2 }],
  });
  expect(result.subarray(20 + len)).toEqual(original.data);
  // Draco is decoded in memory (tests/physicalModelDraco.test.ts); Meshopt stays an explicit refusal.
  expect(() => geometryGlb(make({ extensionsUsed: ['EXT_meshopt_compression'] }).glb)).toThrow(/Meshopt geometry/);
  expect(() => geometryGlb(make({ extensionsUsed: ['KHR_draco_mesh_compression'] }).glb)).not.toThrow();
});

test('actual Kojiro/Tane headless strike confirms known forearm cue and detects deliberately wrong contact region', async () => {
  const read = readMove(JSON.parse(readFileSync('moves/iron_forearm.json', 'utf8')));
  if (!read.ok) throw Error(read.problems.join(';'));
  const [attacker, defender] = await Promise.all([physicalModel('kojiro-sakamoto'), physicalModel('tane-whakatau')]);
  const models = { attacker, defender };
  const result = [
    ...physicalScan(read.move, models, {
      ...defaults,
      outcome: 'hit',
      key: 'impact',
      probes: [{ role: 'attacker', part: 'left_foot', otherRole: 'defender', otherPart: 'head' }],
    }),
  ];
  expect(result.find((f) => f.contactId === 'forearm')).toMatchObject({ status: 'pass', evidence: 'sampled-region' });
  expect(result.find((f) => f.category === 'contact' && f.part === 'left_foot')).toMatchObject({
    status: 'fail',
    evidence: 'sampled-region',
  });
}, 20000);
