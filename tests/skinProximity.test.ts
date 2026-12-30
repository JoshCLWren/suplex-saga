import {
  Bone,
  BufferGeometry,
  Float32BufferAttribute,
  MeshBasicMaterial,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
} from 'three';
import { describe, expect, test } from 'vitest';
import { clippingWarnings, type Capsule } from '../src/data/moveFile/clipping';
import type { Vec } from '../src/data/moveFile/vec';
import type { SkinSample } from '../src/scenes/three/fromFile/measureRadii';
import {
  samplePosedRegion,
  selectSkinRegion,
  skinProximity,
  type ContactMoment,
  type SkinRegion,
  type RegionSamples,
} from '../tools/moves/skinProximity';

const moment: ContactMoment = { move: 'running_lariat', outcome: 'hit', pose: 'impact', seconds: 0.77 };
const arm: SkinRegion = { role: 'attacker', model: 'synthetic A', part: 'forearm', bones: ['lowerarm_r'] };
const chest: SkinRegion = {
  role: 'defender',
  model: 'synthetic B',
  part: 'upper chest/neck',
  bones: ['spine_02', 'spine_03', 'neck_01'],
};
const plane = (x: number): Vec[] =>
  Array.from({ length: 9 }, (_, i) => [x, 1.4 + Math.floor(i / 3) / 20, (i % 3) / 20]);
function sample(position: Vec, bone: string, weight = 1): SkinSample {
  return { position, influences: [{ bone, weight }] };
}
function mesh(points: readonly Vec[], name: string, wanted = 1): { mesh: SkinnedMesh; bone: Bone } {
  const geo = new BufferGeometry();
  geo.setAttribute(
    'position',
    new Float32BufferAttribute(
      points.flatMap((point) => [...point]),
      3
    )
  );
  geo.setAttribute(
    'skinIndex',
    new Uint16BufferAttribute(
      points.flatMap(() => [0, 1, 0, 0]),
      4
    )
  );
  geo.setAttribute(
    'skinWeight',
    new Float32BufferAttribute(
      points.flatMap(() => [wanted, 1 - wanted, 0, 0]),
      4
    )
  );
  const body = new SkinnedMesh(geo, new MeshBasicMaterial());
  const bone = new Bone(),
    neighbour = new Bone();
  bone.name = name;
  neighbour.name = 'unrelated';
  body.add(bone, neighbour);
  body.updateMatrixWorld(true);
  body.bind(new Skeleton([bone, neighbour]));
  return { mesh: body, bone };
}

describe('actual sampled skin proximity (offline)', () => {
  test('overlapping capsule proxies can hide an 8cm sampled skin gap', () => {
    const proxies: Capsule[] = [
      { who: 'attacker', part: 'right_forearm', start: [0, 1.4, 0], end: [0, 1.5, 0], radius: 0.09 },
      { who: 'defender', part: 'chest', start: [0.13, 1.4, 0], end: [0.13, 1.5, 0], radius: 0.09 },
    ];
    expect(clippingWarnings('impact', proxies, 0)[0].depthMetres).toBeCloseTo(0.05);
    const first = mesh(plane(0.025), 'lowerarm_r').mesh;
    const second = mesh(plane(0.105), 'spine_03').mesh;
    const result = skinProximity(moment, samplePosedRegion(arm, [first]), samplePosedRegion(chest, [second]));
    expect(result).toMatchObject({
      kind: 'sampled',
      moment,
      first: { region: arm, distinctVertices: 9 },
      second: { region: chest, distinctVertices: 9 },
    });
    if (result.kind !== 'sampled') throw Error('unexpected unknown region');
    expect(result.distanceMetres).toBeCloseTo(0.08);
    expect(result.firstPoint[0]).toBeCloseTo(0.025);
    expect(result.secondPoint[0]).toBeCloseTo(0.105);
  });
  test('deformation and object transforms change world points without a render or mutating the input meshes', () => {
    const first = mesh(plane(0), 'lowerarm_r');
    const second = mesh(plane(0.2), 'spine_03');
    first.bone.position.x = 0.05;
    first.mesh.position.x = 0.03;
    first.mesh.updateMatrixWorld(true);
    const a = samplePosedRegion(arm, [first.mesh]),
      b = samplePosedRegion(chest, [second.mesh]);
    const result = skinProximity(moment, a, b);
    if (result.kind !== 'sampled') throw Error('unknown region');
    expect(result.distanceMetres).toBeCloseTo(0.12);
    expect(first.mesh.position.x).toBe(0.03);
    expect(first.bone.position.x).toBe(0.05);
    expect(samplePosedRegion(arm, [first.mesh])).toEqual(a);
  });
  test('combined high-weight region qualifies; low, missing, duplicate seam and sparse samples stay unknown', () => {
    const valid = selectSkinRegion(
      chest,
      plane(0.1).map((position) => ({
        position,
        influences: [
          { bone: 'spine_02', weight: 0.3 },
          { bone: 'neck_01', weight: 0.3 },
          { bone: 'other', weight: 0.4 },
        ],
      }))
    );
    expect(valid.points).toHaveLength(9);
    const low = samplePosedRegion(arm, [mesh(plane(0), 'lowerarm_r', 0.4).mesh]);
    const missing = samplePosedRegion(arm, [mesh(plane(0), 'unrelated').mesh]);
    const duplicate = selectSkinRegion(
      arm,
      Array.from({ length: 20 }, () => sample([0, 0, 0], 'lowerarm_r'))
    );
    const sparse = selectSkinRegion(
      arm,
      plane(0)
        .slice(0, 7)
        .map((p) => sample(p, 'lowerarm_r'))
    );
    const cases: [RegionSamples, number][] = [
      [low, 0],
      [missing, 0],
      [duplicate, 1],
      [sparse, 7],
    ];
    for (const [region, count] of cases) {
      expect(skinProximity(moment, region, valid)).toMatchObject({
        kind: 'unknown',
        reason: 'insufficient_region_samples',
        first: { distinctVertices: count },
      });
    }
  });
  test('nearest sampled distance is symmetric and stable under ordering; no fixed neighbourhood cutoff', () => {
    const a = selectSkinRegion(
      arm,
      plane(-10).map((p) => sample(p, 'lowerarm_r'))
    );
    const b = selectSkinRegion(
      chest,
      plane(20).map((p) => sample(p, 'neck_01'))
    );
    const result = skinProximity(moment, a, b);
    const reverse = skinProximity(
      moment,
      { ...b, points: [...b.points].reverse() },
      { ...a, points: [...a.points].reverse() }
    );
    if (result.kind !== 'sampled' || reverse.kind !== 'sampled') throw Error('unknown region');
    expect(result.distanceMetres).toBe(30);
    expect(reverse.distanceMetres).toBe(result.distanceMetres);
    expect(reverse.firstPoint).toEqual(result.secondPoint);
    expect(reverse.secondPoint).toEqual(result.firstPoint);
    expect(skinProximity(moment, a, { ...b, points: a.points })).toMatchObject({ kind: 'sampled', distanceMetres: 0 });
  });
  test('matches exhaustive three-dimensional nearest pair for an irregular point cloud', () => {
    const cloud = (offset: number): Vec[] =>
      Array.from({ length: 43 }, (_, i) => [
        Math.sin(i * 39.4 + offset),
        Math.cos(i * 12.9 - offset),
        Math.sin(i * 0.327) + offset,
      ]);
    const a = { region: arm, points: cloud(0.04) };
    const b = { region: chest, points: cloud(0.2) };
    const expected = Math.min(
      ...a.points.flatMap((p) => b.points.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])))
    );
    const got = skinProximity(moment, a, b);
    if (got.kind !== 'sampled') throw Error('unknown region');
    expect(got.distanceMetres).toBeCloseTo(expected, 13);
  });
});
