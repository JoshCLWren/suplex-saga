import { expect, test, vi } from 'vitest';
import { rig } from './support/rig';
import { surfaceProfile } from '../src/scenes/three/fromFile/modelFit';
import { releaseClonedSkins } from '../src/scenes/three/cloneResources';
import type { Skeleton } from '../src/scenes/three/fromFile/skeleton';

const measure = vi.hoisted(() =>
  vi.fn((man: Skeleton) => ({
    measured: 16,
    radii: { chest: man.height() * 0.1 },
  }))
);
vi.mock('../src/scenes/three/fromFile/rosterMeasurements', () => ({ rosterMeasurements: measure }));

import { bindMatchProfile } from '../src/scenes/three/fromFile/matchProfileCache';

test('same immutable model root is measured once, with independent clone radii', () => {
  const source = {},
    other = {};
  const a = rig(),
    b = rig(),
    c = rig(1.2);
  const first = bindMatchProfile(source, a, {});
  const expected = first.radii.chest;
  const second = bindMatchProfile(source, b, {});
  expect(measure).toHaveBeenCalledTimes(1);
  expect(second.radii).toEqual(first.radii);
  expect(surfaceProfile(a)).not.toBe(surfaceProfile(b));
  expect(first.radii).not.toBe(second.radii);
  Reflect.set(first.radii, 'chest', 100);
  expect(surfaceProfile(b).chest).toBe(expected);
  expect(bindMatchProfile(source, rig(), {}).radii.chest).toBe(expected);
  expect(bindMatchProfile(other, c, {}).radii.chest).not.toBe(expected);
  expect(measure).toHaveBeenCalledTimes(2);
});

test('only clone-owned skin textures are released, once per skeleton, not shared model assets', () => {
  const skin = { dispose: vi.fn() },
    otherSkin = { dispose: vi.fn() };
  const material = { dispose: vi.fn() },
    geometry = { dispose: vi.fn() };
  const root = {
    traverse(visit: (node: object) => void) {
      visit({ isSkinnedMesh: true, skeleton: skin, material, geometry });
      visit({ isSkinnedMesh: true, skeleton: skin, material, geometry });
      visit({ isSkinnedMesh: true, skeleton: otherSkin, material, geometry });
      visit({ material, geometry });
    },
  };
  releaseClonedSkins(root);
  expect(skin.dispose).toHaveBeenCalledTimes(1);
  expect(otherSkin.dispose).toHaveBeenCalledTimes(1);
  expect(material.dispose).not.toHaveBeenCalled();
  expect(geometry.dispose).not.toHaveBeenCalled();
});
