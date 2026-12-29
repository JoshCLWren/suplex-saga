/** No meshes, model packs, CDN, WebGL or browser: only a hierarchy of Three bones.
 * Bind coordinates are metres relative to each parent, facing +X, right +Z.
 * Pelvis is at 0.95 m, head joint at 1.66 m, and crown at 1.80 m. */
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
  const pelvis = bone(root, 'pelvis', 0, 0.95, 0);
  const waist = bone(pelvis, 'spine_01', 0, 0.13, 0);
  const ribs = bone(waist, 'spine_02', 0, 0.15, 0);
  const chest = bone(ribs, 'spine_03', 0, 0.16, 0);
  const neck = bone(chest, 'neck_01', 0, 0.16, 0);
  bone(neck, 'Head', 0, 0.11, 0);
  for (const side of [-1, 1]) {
    const s = side < 0 ? 'l' : 'r';
    const arm = bone(chest, `upperarm_${s}`, 0, 0.06, side * 0.2);
    const elbow = bone(arm, `lowerarm_${s}`, 0, -0.3, side * 0.015);
    const hand = bone(elbow, `hand_${s}`, 0, -0.255, 0);
    bone(hand, `middle_01_${s}`, 0, -0.08, 0);
    const thigh = bone(pelvis, `thigh_${s}`, 0, -0.025, side * 0.105);
    const knee = bone(thigh, `calf_${s}`, 0.015, -0.435, 0);
    const foot = bone(knee, `foot_${s}`, -0.015, -0.415, 0);
    bone(foot, `ball_${s}`, 0.135, -0.045, 0);
  }
  return new Skeleton({ Group, Quaternion }, root);
}
