/** Measure capsule radii from skin-weighted surface samples, not character presets.
 * All coordinates are in world metres, in the same bind pose as the capsule axes. */
import type { SkinnedMesh, Vector3 } from 'three';
import { segmentDistance, type Capsule } from '../../../data/moveFile/clipping';
import type { Vec } from '../../../data/moveFile/vec';
import { bodyCapsules, REFERENCE_RADII, type ProxyPart, type PartRadii } from './capsules';
import type { Skeleton } from './skeleton';

export interface SkinSample {
  position: Vec;
  influences: readonly { bone: string; weight: number }[];
}
export interface PartMeasurement {
  part: ProxyPart;
  radius: number;
  source: 'mesh' | 'reference';
  samples: number;
  weight: number;
}

const bones: Record<ProxyPart, readonly string[]> = {
  head: ['Head'],
  neck: ['neck_01'],
  chest: ['spine_02', 'spine_03'],
  belly: ['spine_01'],
  hips: ['pelvis'],
  left_upper_arm: ['upperarm_l'],
  right_upper_arm: ['upperarm_r'],
  left_forearm: ['lowerarm_l'],
  right_forearm: ['lowerarm_r'],
  left_hand: ['hand_l', 'middle_01_l'],
  right_hand: ['hand_r', 'middle_01_r'],
  left_thigh: ['thigh_l'],
  right_thigh: ['thigh_r'],
  left_shin: ['calf_l'],
  right_shin: ['calf_r'],
  left_foot: ['foot_l', 'ball_l'],
  right_foot: ['foot_r', 'ball_r'],
};
function proxy(part: string): part is ProxyPart {
  return Object.hasOwn(REFERENCE_RADII, part);
}

/** Weighted 90th percentile of finite-axis distances; low-weight seam vertices and sparse parts
 * are not reliable. At least 8 distinct vertices and 4 effective full-weight samples are needed.
 * The supplied axes' radii are the defaults; use bodyCapsules to get height-scaled references.
 * This is a robust envelope approximation, not maximum extent or an exact skin surface. */
export function measureRadii(axes: readonly Capsule[], vertices: readonly SkinSample[]): PartMeasurement[] {
  return axes.flatMap((axis) => {
    const part = axis.part;
    if (!proxy(part)) return [];
    const owners = bones[part];
    const distinct = new Map<string, { distance: number; weight: number }>();
    for (const vertex of vertices) {
      if (!vertex.position.every(Number.isFinite)) continue;
      const weight = vertex.influences.reduce(
        (sum, x) => sum + (owners.includes(x.bone) && Number.isFinite(x.weight) && x.weight > 0 ? x.weight : 0),
        0
      );
      if (weight < 0.25) continue;
      const capped = Math.min(1, weight),
        key = vertex.position.join(',');
      const distance = segmentDistance(vertex.position, vertex.position, axis.start, axis.end);
      if (!Number.isFinite(distance)) continue;
      const old = distinct.get(key);
      if (!old || capped > old.weight) distinct.set(key, { distance, weight: capped });
    }
    const sorted = [...distinct.values()].sort((a, b) => a.distance - b.distance || a.weight - b.weight);
    const weight = sorted.reduce((s, x) => s + x.weight, 0);
    let cum = 0;
    const measured = sorted.find((x) => (cum += x.weight) >= weight * 0.9)?.distance;
    const valid = sorted.length >= 8 && weight >= 4 && measured !== undefined && measured > 0;
    return [
      {
        part,
        radius: valid ? measured : axis.radius,
        source: valid ? 'mesh' : 'reference',
        samples: sorted.length,
        weight,
      },
    ];
  });
}
export function measuredProfile(rows: readonly PartMeasurement[]): PartRadii {
  const result: Partial<Record<ProxyPart, number>> = {};
  for (const row of rows) result[row.part] = row.radius;
  return result;
}

/** Read real Three skin weights and deformed positions. Caller supplies the same bind-pose
 * matrices as the skeleton axes and only the body meshes intended for collision estimates.
 * No model mutation, render or CDN import. The vector factory can come from the existing loader. */
export function meshSamples(mesh: SkinnedMesh, vector: () => Vector3): SkinSample[] {
  const geometry = mesh.geometry;
  const index = geometry.getAttribute('skinIndex'),
    weight = geometry.getAttribute('skinWeight');
  const position = geometry.getAttribute('position');
  if (!index || !weight || !position || index.count !== position.count || weight.count !== position.count) return [];
  const result: SkinSample[] = [];
  const v = vector();
  for (let i = 0; i < position.count; i++) {
    mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
    const ids = [index.getX(i), index.getY(i), index.getZ(i), index.getW(i)];
    const weights = [weight.getX(i), weight.getY(i), weight.getZ(i), weight.getW(i)];
    const influences = ids.flatMap((id, j) => {
      const bone = mesh.skeleton.bones[id];
      return bone ? [{ bone: bone.name, weight: weights[j] }] : [];
    });
    result.push({ position: [v.x, v.y, v.z], influences });
  }
  return result;
}
export function measureBody(man: Skeleton, meshes: readonly SkinnedMesh[], vector: () => Vector3): PartMeasurement[] {
  return measureRadii(
    bodyCapsules('attacker', man),
    meshes.flatMap((mesh) => meshSamples(mesh, vector))
  );
}
