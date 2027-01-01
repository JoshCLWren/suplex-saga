import { geometrySample, lowest, regionBones } from './physicalRegions';
import { selectSkinRegion } from './skinProximity';
import type { Role } from '../../src/data/moveFile/sample';
import { sub, length } from '../../src/data/moveFile/vec';
import type { PhysicalModel } from './physicalModel';
import type { GroundSample, Support } from './groundSupport';

/** Snapshot after filePlayback.draw. Track wrist/ankle pivots for drift and skin minima for contact.
 * Only the knee end of a shin counts, even when its ankle is on the mat. */
export function groundSample(model: PhysicalModel, role: Role, seconds: number, support: Support): GroundSample {
  const man = model.skeleton;
  const geometry = geometrySample(model.meshes, true);
  if (geometry.missingMeshes) throw Error('Missing support geometry');
  function gap(side: 'left' | 'right', part: 'hand' | 'foot' | 'knee') {
    const site = `${side}_${part}` as const;
    let { points } = selectSkinRegion({ role, model: model.id, part: site, bones: regionBones[site] }, geometry.skin);
    if (part === 'knee') {
      const suffix = side === 'left' ? 'l' : 'r';
      const knee = man.at('calf_' + suffix),
        ankle = man.at('foot_' + suffix);
      // The sampler's knee mask covers the calf. Exclude vertices nearer the ankle.
      points = points.filter((p) => length(sub(p, knee)) <= length(sub(p, ankle)));
    }
    // Same minimum coverage as physicalCheck's sampled ending region.
    if (points.length < 8) throw Error('Insufficient skin samples for ' + site);
    return lowest(points)![1];
  }
  return {
    seconds,
    support,
    root: man.at('pelvis'),
    joints: {
      left_hand: man.at('hand_l'),
      right_hand: man.at('hand_r'),
      left_knee: man.at('calf_l'),
      right_knee: man.at('calf_r'),
      left_foot: man.at('foot_l'),
      right_foot: man.at('foot_r'),
      left_elbow: man.at('lowerarm_l'),
      right_elbow: man.at('lowerarm_r'),
    },
    gaps: {
      left_hand: gap('left', 'hand'),
      right_hand: gap('right', 'hand'),
      left_knee: gap('left', 'knee'),
      right_knee: gap('right', 'knee'),
      left_foot: gap('left', 'foot'),
      right_foot: gap('right', 'foot'),
    },
  };
}
