import { Vector3 } from 'three';
import { REF, REF_COUNT_ARC, REF_DESCENT, REF_GAIT } from '../../src/data/refereeAsset';
import { REFEREE_POSES } from '../../src/scenes/three/refereePoses';
import { poseFor, type Dir, type Limb, type Pose } from '../../src/scenes/three/poses';
import { POSE } from '../../src/systems/paperDoll';

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixDir = (a: Dir, b: Dir, t: number): Dir => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const mixLimb = (a: Limb, b: Limb, t: number): Limb => [mixDir(a[0], b[0], t), mixDir(a[1], b[1], t)];
function mixPose(p: Pose, q: Pose, t: number, yaw?: number): Pose {
  return {
    ...p,
    lean: mix(p.lean, q.lean, t),
    nod: mix(p.nod ?? 0, q.nod ?? 0, t),
    yaw: yaw ?? mix(p.yaw ?? 0, q.yaw ?? 0, t),
    armL: mixLimb(p.armL, q.armL, t),
    armR: mixLimb(p.armR, q.armR, t),
    legL: mixLimb(p.legL, q.legL, t),
    legR: mixLimb(p.legR, q.legR, t),
    relaxedHands: true,
  };
}

/** Shortest spherical direction arc: no collapsing limb vector midway
 * between nearly opposed hand-up and mat-contact directions. */
export function arcDirection(a: Dir, b: Dir, t: number): Dir {
  const x = new Vector3(...a).normalize(),
    y = new Vector3(...b).normalize();
  const angle = x.angleTo(y),
    sin = Math.sin(angle);
  const v =
    angle < 1e-6 ? x : x.multiplyScalar(Math.sin((1 - t) * angle) / sin).addScaledVector(y, Math.sin(t * angle) / sin);
  return [v.x, v.y, v.z];
}

export function refereeAtlasPoses(): Map<number, Pose> {
  const poses = new Map<number, Pose>(Object.values(REF).map((frame) => [frame, REFEREE_POSES[frame]]));
  const stepMs = REF_GAIT.cycleMs / 4;
  const gait = Array.from({ length: 4 }, (_, i) => ({ ...poseFor(POSE.CYCLE + i), yaw: 25, relaxedHands: true }));
  for (const [i, frame] of REF_GAIT.frames.entries()) {
    const elapsed = REF_GAIT.sampleMs[i] / stepMs,
      segment = Math.floor(elapsed),
      frac = elapsed - segment;
    poses.set(frame, frac ? mixPose(gait[segment], gait[(segment + 1) % 4], frac, 25) : gait[segment]);
  }
  const crouch = REFEREE_POSES[REF.CROUCH];
  for (const [i, frame] of REF_DESCENT.entries())
    poses.set(frame, mixPose(REFEREE_POSES[REF.STAND], crouch, (i + 1) / (REF_DESCENT.length + 1)));
  const up = REFEREE_POSES[REF.HAND_UP],
    down = REFEREE_POSES[REF.SLAP];
  for (const [i, frame] of REF_COUNT_ARC.entries()) {
    const t = (i + 1) / (REF_COUNT_ARC.length + 1);
    poses.set(frame, {
      ...up,
      armR: [arcDirection(up.armR[0], down.armR[0], t), arcDirection(up.armR[1], down.armR[1], t)],
    });
  }
  return poses;
}
