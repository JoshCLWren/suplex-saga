/** Canonical plain bind anatomy used by the reference skeleton and alternate-size presets. */
import { add, length, scale, sub, type Vec } from '../../src/data/moveFile/vec';
import { REFERENCE } from '../../src/scenes/three/fromFile/parts';
interface BoneSpec {
  name: string;
  parent: string | null;
  offset: Vec;
}
const rows: BoneSpec[] = [];
const bone = (parent: string | null, name: string, x: number, y: number, z: number) => {
  rows.push({ name, parent, offset: [x, y, z] });
  return name;
};
const pelvis = bone(null, 'pelvis', 0, 0.95, 0);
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

export const REFERENCE_BONES: readonly BoneSpec[] = rows;
export function referencePoseRig(k: number) {
  const points = new Map<string, Vec>();
  for (const spec of REFERENCE_BONES) {
    const offset = scale(spec.offset, k);
    points.set(spec.name, spec.parent ? add(points.get(spec.parent) ?? [0, 0, 0], offset) : offset);
  }
  const stood = (name: string): Vec => points.get(name) ?? [0, 0, 0];
  return { stood, span: (a: string, b: string) => length(sub(stood(b), stood(a))), height: () => REFERENCE * k };
}
