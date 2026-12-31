// The ordinary singles controls and typed file moves need these actual model-rendered frames.
// No map NPC, old paired move, roster preview, run-in, tag, cage or weapon sprite set.
import { POSE, WALK_STEPS } from '../../systems/paperDoll';

export const GYM_SHEET_FRAMES: readonly number[] = [
  POSE.IDLE,
  POSE.STAND,
  POSE.WALK_1,
  POSE.WALK_2,
  ...[POSE.CYCLE, POSE.RUN, POSE.BREATH, POSE.TAP].flatMap((from) =>
    Array.from({ length: WALK_STEPS }, (_, step) => from + step)
  ),
  POSE.STRIKE,
  POSE.HURT,
  POSE.EXHAUSTED,
  POSE.TAUNT,
  POSE.OVERHEAD,
  POSE.REACH,
  POSE.KICK,
  POSE.FLAT,
  POSE.COVER,
  POSE.FACE_DOWN,
  POSE.SIT,
];

/** The standing support pictures that share the same planted, relaxed pose solver. */
export const NEUTRAL_GYM_FRAMES = [
  POSE.IDLE,
  POSE.STAND,
  POSE.EXHAUSTED,
  ...Array.from({ length: WALK_STEPS }, (_, step) => POSE.BREATH + step),
];

/** Four walking phases plus their two old sheet aliases, no other support poses. */
export const GAIT_GYM_FRAMES = [
  POSE.WALK_1,
  POSE.WALK_2,
  ...Array.from({ length: WALK_STEPS }, (_, step) => POSE.CYCLE + step),
];
