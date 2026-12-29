/** No meshes, model packs, CDN, WebGL or browser: only a hierarchy of Three bones.
 * Bind coordinates are metres relative to each parent, facing +X, right +Z.
 * Pelvis is at 0.95 m, head joint at 1.66 m, and crown at 1.80 m. */
import { REFERENCE_BONES } from './referenceBind';
import { Bone, Group, Quaternion } from 'three';
import { Skeleton } from '../../src/scenes/three/fromFile/skeleton';

export function referenceSkeleton(): Skeleton {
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
    bones.set(spec.name, bone(parent, spec.name, ...spec.offset));
  }
  return new Skeleton({ Group, Quaternion }, root);
}
