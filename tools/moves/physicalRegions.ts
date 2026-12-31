import type { Part } from '../../src/data/moveFile/clipping';
import type { SkinSample } from '../../src/scenes/three/fromFile/measureRadii';
import type { Vec } from '../../src/data/moveFile/vec';
import { Mesh, SkinnedMesh, Vector3 } from 'three';
import type { SurfaceTriangle } from './physicalCrossing';
import { meshSamples } from '../../src/scenes/three/fromFile/measureRadii';

export const regionBones: Record<Part, readonly string[]> = {
  head: ['Head'],
  neck: ['neck_01'],
  chest: ['spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'],
  upper_back: ['spine_02', 'spine_03', 'clavicle_l', 'clavicle_r'],
  belly: ['spine_01'],
  lower_back: ['spine_01'],
  hips: ['pelvis'],
  left_shoulder: ['clavicle_l', 'upperarm_l'],
  right_shoulder: ['clavicle_r', 'upperarm_r'],
  left_upper_arm: ['upperarm_l'],
  right_upper_arm: ['upperarm_r'],
  left_elbow: ['lowerarm_l'],
  right_elbow: ['lowerarm_r'],
  left_forearm: ['lowerarm_l'],
  right_forearm: ['lowerarm_r'],
  left_wrist: ['hand_l'],
  right_wrist: ['hand_r'],
  left_hand: ['hand_l', 'middle_01_l'],
  right_hand: ['hand_r', 'middle_01_r'],
  left_thigh: ['thigh_l'],
  right_thigh: ['thigh_r'],
  left_knee: ['calf_l'],
  right_knee: ['calf_r'],
  left_shin: ['calf_l'],
  right_shin: ['calf_r'],
  left_ankle: ['foot_l'],
  right_ankle: ['foot_r'],
  left_foot: ['foot_l', 'ball_l'],
  right_foot: ['foot_r', 'ball_r'],
};
export interface GeometrySample {
  points: Vec[];
  skin: SkinSample[];
  missingMeshes: number;
  triangles: SurfaceTriangle[];
}
/** Evaluate actual vertices, once per visible mesh per time. Includes rigid gear; no texture alpha or GPU tessellation. */
export function geometrySample(meshes: readonly Mesh[], skinNeeded: boolean, trianglesNeeded = false): GeometrySample {
  const out: GeometrySample = { points: [], skin: [], missingMeshes: 0, triangles: [] };
  const v = new Vector3();
  for (const mesh of meshes) {
    mesh.updateWorldMatrix(true, false);
    const position = mesh.geometry.getAttribute('position');
    if (!position) {
      out.missingMeshes++;
      continue;
    }
    const meshPoints: Vec[] = [];
    if (skinNeeded && mesh instanceof SkinnedMesh) {
      const samples = meshSamples(mesh, () => v);
      if (samples.length !== position.count) {
        out.missingMeshes++;
        continue;
      }
      for (const sample of samples) out.skin.push(sample);
      for (const s of samples)
        if (s.position.every(Number.isFinite)) meshPoints.push(s.position);
        else out.missingMeshes++;
    } else
      for (let i = 0; i < position.count; i++) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
        if (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)) meshPoints.push([v.x, v.y, v.z]);
        else out.missingMeshes++;
      }
    for (const point of meshPoints) out.points.push(point);
    if (trianglesNeeded && meshPoints.length === position.count) {
      const indices = mesh.geometry.index,
        count = indices?.count ?? position.count;
      for (let i = 0; i + 2 < count; i += 3) {
        const a = meshPoints[indices?.getX(i) ?? i],
          b = meshPoints[indices?.getX(i + 1) ?? i + 1],
          c = meshPoints[indices?.getX(i + 2) ?? i + 2];
        if (a && b && c) out.triangles.push({ mesh: mesh.name || '(unnamed)', vertices: [a, b, c] });
      }
    }
  }
  return out;
}
export function lowest(points: readonly Vec[]): Vec | undefined {
  let min: Vec | undefined;
  for (const point of points) if (point.every(Number.isFinite) && (!min || point[1] < min[1])) min = point;
  return min;
}
