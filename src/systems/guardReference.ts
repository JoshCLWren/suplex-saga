/** The approved grounded guard, as data the validator measures against (#1022). */
import { neutralPoseData, neutralSupport } from '../data/neutralPoseData';
import { envelopeFrom, type ArmProportions, type Envelope } from './guardValidator';
import type { Pose } from '../scenes/three/poses';

/** The visually approved staggered match guard: idle, and idle at each breathing lean. Nothing else is calibration. */
export const approvedGuard = (): Pose[] => [
  neutralSupport.idle,
  ...neutralPoseData.breathLeanOffsets.map((offset) => ({
    ...neutralSupport.idle,
    lean: neutralSupport.idle.lean + offset,
  })),
];

/** The elbow envelope of the approved guard on a given body. */
export const approvedGuardEnvelope = (body: ArmProportions): Envelope => envelopeFrom(approvedGuard(), body);
