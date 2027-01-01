import { REF, type RefereeFrame } from '../../data/refereeAsset';
import type { Limb, Pose } from './poses';

// Anatomical directions in the referee's own space. Use the same poser as fighters.
const hang: Limb = [
  [0, -1, 0.12],
  [0.05, -1, 0.04],
];
const standLeg: Limb = [
  [0, -1, 0.1],
  [0, -1, 0],
];
const stand: Pose = { lean: 0, armL: hang, armR: hang, legL: standLeg, legR: standLeg, yaw: 58 };
const stepAhead: Limb = [
  [0.43, -0.9, 0.1],
  [0.05, -1, 0],
];
const stepBack: Limb = [
  [-0.33, -0.95, 0.1],
  [-0.25, -0.96, 0],
];
// Low lunge: front boot and rear knee support the trunk throughout the pin count.
const brace: Limb = [
  [0.7, -0.71, 0.15],
  [0.35, -0.93, 0.04],
];
const kneel: Pose = {
  ...stand,
  lean: 88,
  nod: 22,
  yaw: 21,
  legL: [
    [0.99, 0.22, 0.12],
    [-0.3, -0.95, 0.03],
  ],
  legR: [
    [-0.07, -1, 0.12],
    [-0.91, 0.39, 0.05],
  ],
  armL: brace,
  armR: [
    [0.62, -0.78, 0.16],
    [0.4, -0.92, 0.08],
  ],
};
export const REFEREE_POSES: Record<RefereeFrame, Pose> = {
  [REF.STAND]: stand,
  [REF.WALK]: {
    ...stand,
    yaw: 25,
    lean: 5,
    legL: stepAhead,
    legR: stepBack,
    armL: [
      [-0.2, -1, 0.12],
      [0.25, -0.95, 0.05],
    ],
    armR: [
      [0.3, -0.9, 0.1],
      [0.65, -0.75, 0.04],
    ],
  },
  [REF.CROUCH]: kneel,
  [REF.HAND_UP]: {
    ...kneel,
    armR: [
      [0.25, 0.83, 0.45],
      [0.1, 1, 0.08],
    ],
  },
  [REF.SLAP]: {
    ...kneel,
    armR: [
      [0.2, -1, 0.1],
      [0.6, -0.8, 0.05],
    ],
  },
  [REF.POINT]: {
    ...stand,
    lean: 12,
    yaw: 32,
    armR: [
      [0.98, 0.1, 0.1],
      [1, 0.04, 0],
    ],
  },
  [REF.WAVE]: {
    ...stand,
    armL: [
      [0.15, 0.7, 0.7],
      [0.05, 1, 0.1],
    ],
    armR: [
      [0.15, 0.7, 0.7],
      [0.05, 1, 0.1],
    ],
  },
  [REF.RAISE]: {
    ...stand,
    armL: [
      [0.2, 0.8, 0.5],
      [0.05, 1, 0.08],
    ],
  },
};
