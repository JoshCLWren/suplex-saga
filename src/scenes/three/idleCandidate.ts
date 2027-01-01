// Preview-only grounded idle candidate. The match renderer still uses its
// current atlas until the owner approves actual model motion.
import { Bone, Quaternion, Vector3 } from 'three';
import { neutralSupport } from '../../data/neutralPoseData';
import { bend, type Vec } from '../../data/moveFile/vec';
import type { Poser } from './poser';
import type { Limb, Pose } from './poses';

export const CANDIDATE_BREATH_MS = 1600;
export const CANDIDATE_TIRED_MS = 1200;
export const CANDIDATE_PHASES = 4;
export function idleCandidateSample(phase: number, tired = false) {
  const inhale = Math.sin(phase),
    transfer = Math.cos(phase);
  const base = neutralSupport.idle;
  const arm = ([upper, lower]: Limb, side: number): Limb => [
    [upper[0] + side * inhale * 0.035, upper[1], upper[2]],
    [
      lower[0] + transfer * side * 0.025,
      lower[1] - (tired ? 0.11 : 0) + side * inhale * (tired ? 0.12 : 0.09),
      lower[2],
    ],
  ];
  const pose: Pose = {
    ...base,
    lean: base.lean + (tired ? 5 : 0),
    nod: tired ? 3 : 0,
    armL: arm(base.armL, 1),
    armR: arm(base.armR, -0.65),
  };
  return {
    pose,
    pelvisSide: (tired ? 0.018 : 0.022) * transfer,
    pelvisDrop: 0.006 * Math.abs(transfer),
    chestDegrees: (tired ? 2.1 : 1.45) * inhale,
  };
}
export function candidatePhase(nowMs: number, tired = false) {
  const period = tired ? CANDIDATE_TIRED_MS : CANDIDATE_BREATH_MS;
  return (2 * Math.PI * (Math.floor(nowMs / (period / CANDIDATE_PHASES)) % CANDIDATE_PHASES)) / CANDIDATE_PHASES;
}
const vector = (v: Vector3): Vec => [v.x, v.y, v.z];
const world = (b: Bone) => b.getWorldPosition(new Vector3());

/** Actual solved neutral feet remain the anchors. The tiny pelvis translation
 * is refused if either leg cannot reach; no silently stretched limbs. */
export class PlantedIdleCandidate {
  private bones = new Map<string, Bone>();
  private pelvisBind: Vector3;
  constructor(readonly poser: Poser) {
    poser.holder.traverse((o: unknown) => {
      if (o instanceof Bone) this.bones.set(o.name, o);
    });
    this.pelvisBind = this.bone('pelvis').position.clone();
  }
  private bone(name: string) {
    const b = this.bones.get(name);
    if (!b) throw Error('Missing idle rig bone ' + name);
    return b;
  }
  private rotate(b: Bone, q: Quaternion) {
    const w = b.getWorldQuaternion(new Quaternion()),
      p = b.parent!.getWorldQuaternion(new Quaternion());
    b.quaternion.copy(p.invert().multiply(q).multiply(w));
    b.updateWorldMatrix(false, true);
  }
  private aim(b: Bone, child: Bone, point: Vector3) {
    const at = world(b);
    this.rotate(
      b,
      new Quaternion().setFromUnitVectors(world(child).sub(at).normalize(), point.clone().sub(at).normalize())
    );
  }
  apply(phase: number, tired = false) {
    const sample = idleCandidateSample(phase, tired),
      pelvis = this.bone('pelvis');
    pelvis.position.copy(this.pelvisBind);
    this.poser.apply(sample.pose);
    const legs = (['l', 'r'] as const).map((side) => {
      const thigh = this.bone('thigh_' + side),
        calf = this.bone('calf_' + side),
        foot = this.bone('foot_' + side);
      const hip = world(thigh),
        knee = world(calf),
        ankle = world(foot);
      return {
        thigh,
        calf,
        foot,
        hip,
        knee,
        ankle,
        a: hip.distanceTo(knee),
        b: knee.distanceTo(ankle),
        rotation: foot.getWorldQuaternion(new Quaternion()),
      };
    });
    const shift = new Vector3(0, -sample.pelvisDrop, sample.pelvisSide).applyQuaternion(this.poser.holder.quaternion);
    const reachable = legs.every((l) => {
      const distance = l.hip.clone().add(shift).distanceTo(l.ankle);
      return distance < l.a + l.b - 0.0001 && distance > Math.abs(l.a - l.b) + 0.0001;
    });
    if (reachable) {
      pelvis.position.copy(pelvis.parent!.worldToLocal(world(pelvis).add(shift)));
      pelvis.updateWorldMatrix(false, true);
      for (const l of legs) {
        const hip = world(l.thigh),
          pole = l.knee.clone().sub(l.hip);
        const solution = bend(vector(hip), vector(l.ankle), l.a, l.b, vector(pole));
        this.aim(l.thigh, l.calf, new Vector3(...solution.joint));
        this.aim(l.calf, l.foot, l.ankle);
        this.rotate(l.foot, l.rotation.clone().multiply(l.foot.getWorldQuaternion(new Quaternion()).invert()));
      }
    }
    const chest = this.bone('spine_03');
    const ribAxis = new Vector3(0, 0, 1).applyQuaternion(this.poser.holder.quaternion);
    this.rotate(chest, new Quaternion().setFromAxisAngle(ribAxis, (Math.PI * sample.chestDegrees) / 180));
    return reachable;
  }
}
