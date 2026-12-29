import {
  Bone,
  BufferGeometry,
  Float32BufferAttribute,
  Uint16BufferAttribute,
  MeshBasicMaterial,
  Skeleton,
  SkinnedMesh,
  Vector3,
} from 'three';
import { test, expect } from 'vitest';
import { measureRadii, measuredProfile, meshSamples, type SkinSample } from '../src/scenes/three/fromFile/measureRadii';
import { bodyCapsules } from '../src/scenes/three/fromFile/capsules';
import { clippingParts, clippingWarnings, type Capsule } from '../src/data/moveFile/clipping';
import { referenceSkeleton } from '../tools/moves/referenceRig';

function meshWithRadius(radius: number): SkinnedMesh {
  const positions: number[] = [],
    indices: number[] = [],
    weights: number[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    positions.push(radius * Math.cos(a), 0.5, radius * Math.sin(a));
    indices.push(0, 0, 0, 0);
    weights.push(1, 0, 0, 0);
  }
  const geom = new BufferGeometry();
  geom.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geom.setAttribute('skinIndex', new Uint16BufferAttribute(indices, 4));
  geom.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4));
  const m = new SkinnedMesh(geom, new MeshBasicMaterial());
  const b = new Bone();
  b.name = 'spine_03';
  m.add(b);
  m.updateMatrixWorld(true);
  m.bind(new Skeleton([b]));
  return m;
}
const axis: Capsule = { who: 'attacker', part: 'chest', start: [0, 0, 0], end: [0, 1, 0], radius: 0.145 };
test('actual synthetic skinned mesh dimensions vary by model; missing coverage uses reference', () => {
  const small = meshSamples(meshWithRadius(0.12), () => new Vector3());
  const big = meshSamples(meshWithRadius(0.24), () => new Vector3());
  const neck: Capsule = { ...axis, part: 'neck', radius: 0.064 };
  const a = measureRadii([axis, neck], small),
    b = measureRadii([axis, neck], big);
  expect(a[0].radius).toBeCloseTo(0.12);
  expect(b[0].radius).toBeCloseTo(0.24);
  expect(a[0].samples).toBe(16);
  expect(a[1]).toMatchObject({ radius: 0.064, source: 'reference', samples: 0 });
  expect(measuredProfile(a)).toEqual({ chest: a[0].radius, neck: 0.064 });
});
test('outliers, duplicate seams, and sparse or wrong bone weights do not dominate', () => {
  const vertices = meshSamples(meshWithRadius(0.15), () => new Vector3());
  const outlier: SkinSample = { position: [3, 0.5, 0], influences: [{ bone: 'spine_03', weight: 1 }] };
  const seam: SkinSample = {
    position: [4, 0.5, 0],
    influences: [
      { bone: 'spine_03', weight: 0.1 },
      { bone: 'head', weight: 0.9 },
    ],
  };
  const profile = measureRadii([axis], [...vertices, ...Array(20).fill(outlier), seam]);
  expect(profile[0].radius).toBeCloseTo(0.15);
  expect(measureRadii([axis], [...Array(20).fill(outlier)])[0].source).toBe('reference');
  expect(measureRadii([axis], [])[0].radius).toBe(0.145);
  expect(measureRadii(bodyCapsules('defender', referenceSkeleton()), []).every((r) => r.source === 'reference')).toBe(
    true
  );
});
test('both participants in every warning are red, deduplicated at worst depth', () => {
  const head: Capsule = { who: 'defender', part: 'head', start: [0, 0.5, 0], end: [0, 0.5, 0], radius: 0.1 };
  const hand: Capsule = { ...head, who: 'attacker', part: 'left_hand', radius: 0.04 };
  const rows = clippingWarnings('apex', [axis, head, hand]);
  const parts = clippingParts(rows);
  expect(parts).toHaveLength(3);
  expect(parts.find((p) => p.role === 'defender' && p.id === 'head')?.depthMetres).toBeCloseTo(0.245);
});
