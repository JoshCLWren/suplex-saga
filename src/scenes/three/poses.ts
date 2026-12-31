// How a 3D man holds himself for every picture the 2D game asks for.
import { POSE, WALK_STEPS } from '../../systems/paperDoll';
import { stillFor } from './stills';

/** A direction in the man's own space: forward, up, out from his side. */
export type Dir = readonly [fwd: number, up: number, out: number];
/** Upper bone, then lower bone: shoulder to elbow and elbow to hand, or hip to knee and knee to foot. */
export type Limb = readonly [Dir, Dir];

export interface Pose {
  /** Limbs are given as seen on screen (right, up, toward the viewer) instead of from the man's side. */
  seen?: boolean;
  /** Trunk tipped toward the right of the picture, degrees. */
  tilt?: number;
  /** Hands closed. */
  fist?: boolean;
  /** Standing support only: preserve boot orientation and plant both actual soles. */
  planted?: boolean;
  /** Natural relaxed fingers, not an open bind hand or a fully closed fist. */
  relaxedHands?: boolean;
  /** Gaze counterturn strength; neutral attire should not twist with a 25° neck turn. */
  headWatch?: number;
  /** Forward lean of the trunk, degrees. */
  lean: number;
  armL: Limb;
  armR: Limb;
  legL: Limb;
  legR: Limb;
  /** Head tipped forward (positive) or back, degrees. */
  nod?: number;
  /** The whole body toppled, degrees: positive onto his back, negative onto his face. */
  roll?: number;
  /** How far off the mat, in metres. */
  lift?: number;
  /** Turned from facing the right of the ring, degrees. Positive shows the viewer his chest. */
  yaw?: number;
}

const hang: Limb = [
  [0, -1, 0.14],
  [0.08, -1, 0.06],
];
// A relaxed staggered wrestling guard: elbows close to the ribs, one hand leading.
const guardLead: Limb = [
  [0.12, -0.98, 0.14],
  [0.46, -0.87, 0.04],
];
const guardRear: Limb = [
  [-0.04, -0.99, 0.14],
  [0.28, -0.96, 0.06],
];
const reach: Limb = [
  [0.85, -0.35, 0.3],
  [0.95, 0.15, -0.15],
];
const straight: Limb = [
  [0, -1, 0.06],
  [0, -1, 0],
];
const braced: Limb = [
  [0.5, -0.7, 0.55],
  [-0.12, -1, 0.12],
];
const tucked: Limb = [
  [0.85, -0.3, 0.15],
  [-0.4, -0.9, 0],
];
const seated: Limb = [
  [1, -0.05, 0.15],
  [0.05, -1, 0],
];

const guardFrontLeg: Limb = [
  [0.36, -0.91, 0.27],
  [-0.1, -1, 0.06],
];
const guardBackLeg: Limb = [
  [-0.25, -0.96, 0.26],
  [-0.1, -1, 0.04],
];
const ready: Pose = {
  lean: 5,
  planted: true,
  relaxedHands: true,
  headWatch: 0.12,
  armL: guardLead,
  armR: guardRear,
  legL: guardFrontLeg,
  legR: guardBackLeg,
};
const legacyReady: Pose = {
  lean: 9,
  armL: [
    [0.28, -0.94, 0.17],
    [0.78, 0.58, -0.08],
  ],
  armR: [
    [-0.09, -0.98, 0.14],
    [0.48, 0.86, -0.12],
  ],
  legL: guardFrontLeg,
  legR: guardBackLeg,
};
const upright: Pose = { lean: 0, armL: hang, armR: hang, legL: straight, legR: straight, yaw: 45 };

// only the old paired moves ask for these; everything else is in stills.ts
const BY_POSE: Partial<Record<number, Pose>> = {
  [POSE.IDLE]: ready,
  [POSE.BRIDGE]: { lean: -45, nod: -30, armL: reach, armR: reach, legL: tucked, legR: braced },
  [POSE.UPSIDE_DOWN]: { ...upright, roll: 180, lift: 0.5 },
  [POSE.SIT_PULL]: { lean: -15, armL: reach, armR: reach, legL: seated, legR: seated },
  [POSE.BELLY_PULLED]: { ...upright, lean: -35, nod: -20, roll: -88, yaw: 15 },
};

/** The pose for a sheet frame. Frames that only the old paintings used show him ready. */
export function poseFor(frame: number): Pose {
  const step = (first: number) => (frame >= first && frame < first + WALK_STEPS ? frame - first : -1);
  const still = stillFor(frame);
  if (still) return still;
  const breath = step(POSE.BREATH);
  if (breath >= 0) return { ...ready, lean: ready.lean + [0, 2, 3, 1][breath] };
  return BY_POSE[frame] ?? legacyReady;
}
