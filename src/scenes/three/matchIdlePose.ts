import { neutralSupport } from '../../data/neutralPoseData';
import { POSE } from '../../systems/paperDoll';
import type { Limb, Pose } from './poses';

/** Two spare cells in the final gym-only atlas row. Non-gym sprite sheets don't use them. */
export const INHALE_TIRED = 86;
export const EXHALE_TIRED = 87;
export const MATCH_IDLE_FRAMES = [
  POSE.BREATH,
  POSE.BREATH + 1,
  POSE.BREATH + 2,
  POSE.BREATH + 3,
  POSE.EXHAUSTED,
  INHALE_TIRED,
  EXHALE_TIRED,
];

/** Leave the feet, hips, body yaw and metre framing exactly as in the standing guard.
 * The lean comes from the spine and the side shift comes from the upper torso, not the root. */
export function matchIdlePose(frame: number): Pose | undefined {
  const stand = neutralSupport.idle;
  const index = frame - POSE.BREATH;
  const tired = frame === POSE.EXHAUSTED || frame === INHALE_TIRED || frame === EXHALE_TIRED;
  if (!tired && (index < 0 || index > 3)) return undefined;
  const inhale = tired ? (frame === INHALE_TIRED ? 1 : frame === EXHALE_TIRED ? -1 : 0) : [0, 1, 0.4, -0.65][index];
  const shift = tired ? inhale * 0.7 : [0.8, -1.9, -2.6, 1.7][index];
  const guard = ([upper, lower]: Limb, direction: number): Limb => [
    upper,
    [lower[0], lower[1] - (tired ? 0.14 : 0) + direction * inhale * 0.075, lower[2]],
  ];
  return {
    ...stand,
    lean: stand.lean + (tired ? 5 : 0) + inhale * (tired ? 2.2 : 1.3),
    tilt: shift,
    nod: (tired ? 3 : 0) + inhale * 0.9,
    armL: guard(stand.armL, 1),
    armR: guard(stand.armR, -0.65),
  };
}
