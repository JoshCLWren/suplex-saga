/** Hand-written poses for the guard validator tests: numbers only, no assets. */
import { neutralSupport } from '../../src/data/neutralPoseData';
import type { Limb, Pose } from '../../src/scenes/three/poses';

type Arms = Pick<Pose, 'armL' | 'armR' | 'lean'>;

/** The recurring fault: elbows lifted to about shoulder height and pushed out, hands folded in. */
const wing: Limb = [
  [0.05, 0.1, 0.99],
  [0.7, 0.5, -0.5],
];
export const chickenWing: Arms = { lean: 2, armL: wing, armR: wing };

/** Only one elbow winged: the side must not matter. */
export const oneWing: Arms = { ...chickenWing, armL: neutralSupport.idle.armL };

/** A normal guard that is not the approved pose: hands a little higher and closer in, upper arms near where they were. */
const nudged = (limb: Limb): Limb => [
  [limb[0][0] + 0.06, limb[0][1] + 0.02, limb[0][2] - 0.04],
  [0.7, 0.35, -0.1],
];
export const normalGuard: Arms = {
  lean: neutralSupport.idle.lean,
  armL: nudged(neutralSupport.idle.armL),
  armR: nudged(neutralSupport.idle.armR),
};

/** A guard raised on purpose, as a strike or block would: arms up in front of the face. */
export const raisedOnPurpose: Arms = {
  lean: 6,
  armL: [
    [0.55, 0.6, 0.35],
    [0.6, 0.7, -0.3],
  ],
  armR: [
    [0.55, 0.6, 0.35],
    [0.6, 0.7, -0.3],
  ],
};
