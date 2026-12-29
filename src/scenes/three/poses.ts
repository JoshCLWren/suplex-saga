// How a 3D man holds himself for every picture the 2D game asks for.
import { POSE, WALK_STEPS } from '../../systems/paperDoll';

/** A direction in the man's own space: forward, up, out from his side. */
export type Dir = readonly [fwd: number, up: number, out: number];
/** Upper bone, then lower bone: shoulder to elbow and elbow to hand, or hip to knee and knee to foot. */
export type Limb = readonly [Dir, Dir];

export interface Pose {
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
// the 2D men's ready stance: elbows out, hands up, feet far apart, knees bent, chest to the viewer
const guardLead: Limb = [
  [0.25, -0.75, 0.62],
  [0.8, 0.55, -0.05],
];
const guardRear: Limb = [
  [-0.05, -0.8, 0.6],
  [0.7, 0.6, -0.35],
];
const reach: Limb = [
  [0.85, -0.35, 0.3],
  [0.95, 0.15, -0.15],
];
const high: Limb = [
  [0.25, 0.95, 0.35],
  [0.15, 1, -0.05],
];
const straight: Limb = [
  [0, -1, 0.06],
  [0, -1, 0],
];
const braced: Limb = [
  [0.5, -0.7, 0.55],
  [-0.12, -1, 0.12],
];
const trailing: Limb = [
  [-0.05, -0.75, 0.65],
  [-0.3, -0.95, 0.15],
];
const tucked: Limb = [
  [0.85, -0.3, 0.15],
  [-0.4, -0.9, 0],
];
const seated: Limb = [
  [1, -0.05, 0.15],
  [0.05, -1, 0],
];

const ready: Pose = { lean: 16, armL: guardLead, armR: guardRear, legL: braced, legR: trailing };
const upright: Pose = { lean: 0, armL: hang, armR: hang, legL: straight, legR: straight, yaw: 45 };
const flat: Pose = { ...upright, roll: 88, yaw: 15 };
const prone: Pose = { ...upright, roll: -88, yaw: 15, armL: high, armR: high };

const BY_POSE: Partial<Record<number, Pose>> = {
  [POSE.IDLE]: ready,
  [POSE.STAND]: upright,
  [POSE.STRIKE]: {
    ...ready,
    lean: 24,
    armR: [
      [1, -0.02, 0.05],
      [1, 0.02, -0.08],
    ],
  },
  [POSE.OVERHEAD]: { ...ready, lean: -4, armL: high, armR: high },
  [POSE.HURT]: {
    ...ready,
    lean: -22,
    nod: -25,
    armL: [
      [0.2, -0.5, 0.75],
      [0.6, -0.1, 0.4],
    ],
    armR: [
      [-0.35, -0.6, 0.6],
      [0.2, -0.3, 0.3],
    ],
  },
  [POSE.EXHAUSTED]: {
    ...ready,
    lean: 48,
    nod: -15,
    armL: [
      [0.3, -0.95, 0.2],
      [-0.1, -1, -0.1],
    ],
    armR: [
      [0.3, -0.95, 0.2],
      [-0.1, -1, -0.1],
    ],
  },
  [POSE.TAUNT]: {
    ...upright,
    lean: -6,
    armL: [
      [0, 0.45, 1],
      [0.1, 1, 0.15],
    ],
    armR: [
      [0, 0.45, 1],
      [0.1, 1, 0.15],
    ],
  },
  [POSE.REACH]: { ...ready, lean: 26, armL: reach, armR: reach },
  [POSE.WAIST_LOCK]: {
    ...ready,
    lean: 34,
    armL: [
      [0.8, -0.55, 0.35],
      [0.75, -0.05, -0.65],
    ],
    armR: [
      [0.8, -0.55, 0.35],
      [0.75, -0.05, -0.65],
    ],
  },
  [POSE.BRIDGE]: { ...ready, lean: -45, nod: -30, armL: reach, armR: reach, legL: tucked, legR: braced },
  [POSE.UPSIDE_DOWN]: { ...upright, roll: 180, lift: 0.5 },
  [POSE.KICK]: {
    ...ready,
    lean: -14,
    legR: [
      [1, -0.05, 0.05],
      [1, 0.05, 0],
    ],
    legL: straight,
  },
  [POSE.AIRBORNE]: { ...ready, lean: 25, armL: reach, armR: high, legL: tucked, legR: trailing, lift: 0.3 },
  [POSE.FLAT]: flat,
  // the same picture stands for a man lying on his face and a man covering him
  [POSE.COVER]: { ...prone, roll: -80, lean: 6, armL: reach, armR: reach },
  [POSE.BACK]: { ...ready, yaw: 150 },
  [POSE.SIT_PULL]: { lean: -15, armL: reach, armR: reach, legL: seated, legR: seated },
  [POSE.BELLY_PULLED]: { ...prone, lean: -35, nod: -20 },
  [POSE.CLOTHESLINE]: {
    ...ready,
    lean: 12,
    yaw: 55,
    armR: [
      [0.55, 0, 0.85],
      [0.65, 0.05, 0.75],
    ],
  },
  [POSE.WIND_UP]: {
    ...ready,
    lean: 4,
    armR: [
      [-0.75, 0.2, 0.55],
      [-0.2, 0.95, 0.15],
    ],
  },
  [POSE.SWING]: { ...ready, lean: 30, armL: reach, armR: reach },
  [POSE.HEADLOCK]: {
    ...ready,
    lean: 14,
    armR: [
      [0.7, -0.15, 0.65],
      [0.3, 0, -0.95],
    ],
    armL: reach,
  },
  [POSE.SIT]: {
    lean: 8,
    armL: [
      [0.3, -0.9, 0.2],
      [0.9, -0.3, 0],
    ],
    armR: [
      [0.3, -0.9, 0.2],
      [0.9, -0.3, 0],
    ],
    legL: seated,
    legR: seated,
  },
  [POSE.THROWN]: { ...ready, lean: -20, armL: high, armR: reach, legL: tucked, legR: trailing, roll: 65, lift: 0.4 },
  [POSE.HANG]: { ...upright, armL: high, armR: high, legL: trailing, legR: braced, yaw: 15 },
  [POSE.CLING]: { ...ready, lean: 28, armL: reach, armR: reach, legL: tucked, legR: braced },
  [POSE.HEAVE]: { ...ready, lean: -8, armL: high, armR: reach },
  [POSE.DRINK]: {
    ...upright,
    nod: -25,
    armR: [
      [0.5, -0.55, 0.3],
      [0.1, 1, -0.65],
    ],
  },
  [POSE.TAG]: {
    ...ready,
    lean: 16,
    armR: [
      [0.85, 0.2, 0.1],
      [0.9, 0.45, 0],
    ],
    armL: hang,
  },
  [POSE.HOOK]: {
    ...ready,
    lean: 10,
    armR: [
      [0.55, 0.05, 0.75],
      [0.9, 0.2, -0.35],
    ],
  },
  [POSE.SPOT]: { ...ready, lean: 10, armL: reach, armR: reach, yaw: 25 },
};

/** A walk or run, one of its four steps. `front` is the leg swinging forward. */
function stride(step: number, run: boolean): Pose {
  const swing = run ? 0.75 : 0.45;
  const contact = step % 2 === 0;
  const front = step < 2 ? 1 : -1;
  const planted: Limb = [
    [0, -1, 0.08],
    [-0.05, -1, 0],
  ];
  const passing: Limb = [
    [run ? 0.75 : 0.4, -0.8, 0.08],
    [run ? -0.75 : -0.45, -0.75, 0],
  ];
  const ahead: Limb = [
    [swing, -0.9, 0.08],
    [swing * 0.5, -1, 0],
  ];
  const behind: Limb = [
    [-swing, -0.9, 0.08],
    [-swing * 1.5, -0.75, 0],
  ];
  const legL = contact ? (front > 0 ? ahead : behind) : front > 0 ? planted : passing;
  const legR = contact ? (front > 0 ? behind : ahead) : front > 0 ? passing : planted;
  const arm = (dir: number): Limb => {
    const a = contact ? dir * swing * 0.8 : 0;
    return run
      ? [
          [a, -0.85, 0.3],
          [a + 0.75, -0.15, 0],
        ]
      : [
          [a, -1, 0.16],
          [a + 0.3, -0.95, 0.05],
        ];
  };
  return { lean: run ? 20 : 6, armL: arm(-front), armR: arm(front), legL, legR };
}

/** The pose for a sheet frame. Frames that only the old paintings used show him ready. */
export function poseFor(frame: number): Pose {
  const step = (first: number) => (frame >= first && frame < first + WALK_STEPS ? frame - first : -1);
  if (step(POSE.CYCLE) >= 0) return stride(step(POSE.CYCLE), false);
  if (step(POSE.RUN) >= 0) return stride(step(POSE.RUN), true);
  if (frame === POSE.WALK_1) return stride(0, false);
  if (frame === POSE.WALK_2) return stride(2, false);
  const breath = step(POSE.BREATH);
  if (breath >= 0) return { ...ready, lean: ready.lean + [0, 2, 3, 1][breath] };
  const tap = step(POSE.TAP);
  if (tap >= 0) {
    // hand up, on its way down, flat on the mat, lifting
    const up = [0.9, 0.45, 0, 0.3][tap];
    const arm: Limb = [
      [up, 1 - up, 0.45],
      [up, 1 - up, 0],
    ];
    return { ...prone, lean: -12, armR: arm };
  }
  return BY_POSE[frame] ?? ready;
}
