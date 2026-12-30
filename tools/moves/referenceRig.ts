/** No meshes, model packs, CDN, WebGL or browser: only a hierarchy of Three bones.
 * Bind coordinates are metres relative to each parent, facing +X, right +Z.
 * Pelvis is at 0.95 m, head joint at 1.66 m, and crown at 1.80 m. */
import type { Size } from '../../src/data/moveFile/sample';
import { scale } from '../../src/data/moveFile/vec';
import { REFERENCE_BONES } from './referenceBind';
import { Bone, Group, Quaternion } from 'three';
import { Skeleton } from '../../src/scenes/three/fromFile/skeleton';

/** Representative diagnostic heights, not measurements of any roster model. */
export const REFERENCE_HEIGHTS: Readonly<Record<Size, number>> = { small: 1.55, medium: 1.8, huge: 2.15 };

export function referenceSkeleton(size: Size = 'medium'): Skeleton {
  // Skeleton.height() estimates the crown by adding a fixed 14 cm to the head joint.
  // Scale the whole original bind hierarchy to yield the requested measured height.
  const factor = (REFERENCE_HEIGHTS[size] - 0.14) / (REFERENCE_HEIGHTS.medium - 0.14);
  const root = new Group();
  const bone = (parent: Group | Bone, name: string, x: number, y: number, z: number) => {
    const b = new Bone();
    b.name = name;
    b.position.set(x, y, z);
    parent.add(b);
    return b;
  };
  const bones = new Map<string, Bone>();
  for (const spec of REFERENCE_BONES) {
    const parent = spec.parent ? bones.get(spec.parent) : root;
    if (!parent) throw Error('Reference bone missing parent: ' + spec.name);
    bones.set(spec.name, bone(parent, spec.name, ...scale(spec.offset, factor)));
  }
  return new Skeleton({ Group, Quaternion }, root);
}
