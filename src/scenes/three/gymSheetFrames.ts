// The ordinary singles controls and typed file moves need these actual model-rendered frames.
// No map NPC, old paired move, roster preview, run-in, tag, cage or weapon sprite set.
import { POSE, WALK_STEPS } from '../../systems/paperDoll';
import { EXHALE_TIRED, INHALE_TIRED } from './matchIdlePose';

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
  INHALE_TIRED,
  EXHALE_TIRED,
  POSE.TAUNT,
  POSE.OVERHEAD,
  POSE.REACH,
  POSE.KICK,
  POSE.FLAT,
  POSE.COVER,
  POSE.FACE_DOWN,
  POSE.SIT,
  POSE.SIDE_DOWN,
  POSE.GETUP_ROLL,
  POSE.GETUP_ELBOW,
  POSE.GETUP_KNEE,
  POSE.GETUP_HANDS_KNEES,
  POSE.GETUP_FOOT,
  POSE.GETUP_FACE_PUSH,
  POSE.GETUP_CROUCH,
];

/** The standing support pictures that share the same planted, relaxed pose solver. */
export const NEUTRAL_GYM_FRAMES = [
  POSE.IDLE,
  POSE.STAND,
  POSE.EXHAUSTED,
  INHALE_TIRED,
  EXHALE_TIRED,
  ...Array.from({ length: WALK_STEPS }, (_, step) => POSE.BREATH + step),
];
