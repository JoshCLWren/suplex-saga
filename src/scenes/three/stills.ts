// The pictures between moves, each limb copied from the 2D painting as it looks on screen:
// right, up, toward the viewer. "Lead" is the arm or leg on the right of the picture, "rear" the left one.
import { POSE, WALK_STEPS } from '../../systems/paperDoll';
import type { Limb, Pose } from './poses';

const l = (ux: number, uy: number, uz: number, x: number, y: number, z: number): Limb => [
  [ux, uy, uz],
  [x, y, z],
];
/** armL and legL are his left, which is the right of the picture. */
const seen = (rest: Omit<Pose, 'seen' | 'lean'> & { lean?: number }): Pose => ({ lean: 0, ...rest, seen: true });

const legR = l(0.22, -1, 0, 0.1, -1, 0);
const legL = l(-0.22, -1, 0, -0.1, -1, 0);
/** Lying: along the mat, toward the feet at the right of the picture. */
const along = (z: number) => l(1, -0.05, z, 1, 0, z * 0.3);

const outR = l(0.45, -0.9, 0.1, 0.25, -1, 0.15);
const outL = l(-0.45, -0.9, 0.1, -0.2, -1, 0.15);
const stand = seen({ armL: outR, armR: outL, legL: legR, legR: legL, yaw: 68 });
// lying, he is turned so his chest shows, as if seen a little from above
const flat = seen({ armL: along(-0.25), armR: along(0.35), legL: along(-0.1), legR: along(0.12), roll: 88, yaw: 55 });
const propped = l(0.15, -1, 0.2, 1, -0.1, 0.1);
const behind = l(-1, -0.02, 0.1, -1, 0.05, 0);
const footUp = l(-1, -0.02, 0.1, -0.7, 0.7, 0);
const prone = seen({
  lean: -22,
  nod: -15,
  tilt: -30,
  armL: propped,
  armR: propped,
  legL: behind,
  legR: footUp,
  roll: -88,
  yaw: 52,
});

/** Four steps: each leg in turn swings through while the other carries him. */
function walk(step: number): Pose {
  const ahead = l(0.45, -0.9, 0, 0.3, -1, 0);
  const back = l(-0.4, -0.92, 0, -0.55, -0.82, 0);
  const planted = l(0.05, -1, 0, -0.05, -1, 0);
  const lifted = l(0.3, -0.95, 0, -0.45, -0.85, 0);
  const legs = [
    [ahead, back],
    [planted, lifted],
    [back, ahead],
    [lifted, planted],
  ][step % 4];
  const swing = [-0.3, 0, 0.3, 0][step % 4];
  return seen({
    lean: 4,
    tilt: 6,
    fist: true,
    armL: l(0.3 + swing, -1, 0, 0.2 + swing * 1.6, -0.9, 0.2),
    armR: l(-0.3 - swing, -1, 0, -0.15 - swing * 1.6, -0.9, 0.2),
    legL: legs[0],
    legR: legs[1],
    yaw: 50,
  });
}

function run(step: number): Pose {
  const drive = l(0.85, -0.55, 0, 0.1, -1, 0);
  const kick = l(-0.35, -0.9, 0, -1, -0.15, 0);
  const land = l(0.45, -0.9, 0, 0.45, -0.9, 0);
  const pass = l(0.2, -1, 0, -0.7, -0.6, 0);
  const legs = [
    [drive, kick],
    [land, pass],
    [kick, drive],
    [pass, land],
  ][step % 4];
  const pump = [-0.45, -0.1, 0.45, 0.1][step % 4];
  return seen({
    tilt: 16,
    fist: true,
    armL: l(0.35 + pump, -0.8, 0, 0.8 + pump, 0.35, 0.2),
    armR: l(-0.45 - pump, -0.75, 0, 0.35 - pump, 0.5, 0.3),
    legL: legs[0],
    legR: legs[1],
    yaw: 45,
  });
}

/** Face down, the near hand slapping: high, on its way down, flat, lifting. */
function tap(step: number): Pose {
  const arm = [
    l(-0.25, 0.9, 0.3, -0.05, 1, 0),
    l(0.1, 0.65, 0.45, 0.45, 0.8, 0),
    l(0.5, -0.45, 0.6, 1, -0.15, 0.2),
    l(0.1, 0.45, 0.45, 0.55, 0.65, 0),
  ][step];
  return { ...prone, tilt: -55, armR: arm };
}

const STILLS: Partial<Record<number, Pose>> = {
  [POSE.STAND]: stand,
  [POSE.FLAT]: flat,
  [POSE.COVER]: prone,
  [POSE.HURT]: seen({
    tilt: -14,
    nod: -20,
    armL: l(0.9, -0.15, 0, 0.85, 0.45, 0.1),
    armR: l(-0.9, -0.3, 0, -0.75, 0.5, 0.3),
    legL: l(0.75, -0.65, 0, 0.8, -0.6, 0),
    legR: l(-0.1, -1, 0.1, -0.2, -1, 0),
  }),
  [POSE.EXHAUSTED]: seen({
    lean: 30,
    tilt: 20,
    nod: 10,
    armL: l(0.35, -0.9, 0.2, 0.5, -0.65, 0.45),
    armR: l(-0.15, -0.95, 0.35, 0.65, -0.55, 0.45),
    legL: l(0.75, -0.2, 0.62, 0.05, -1, 0),
    legR: l(-0.15, -1, 0, -1, -0.05, 0),
  }),
  [POSE.TAUNT]: seen({
    fist: true,
    yaw: 82,
    armL: l(1, -0.05, 0, -0.55, 0.75, 0.15),
    armR: l(-1, -0.05, 0, 0.55, 0.75, 0.15),
    legL: l(0.3, -0.95, 0, 0.12, -1, 0),
    legR: l(-0.3, -0.95, 0, -0.12, -1, 0),
  }),
  [POSE.TAG]: seen({
    tilt: 20,
    armL: l(1, 0.1, 0.1, 1, 0.3, 0.1),
    armR: l(-0.75, -0.65, 0.1, -0.5, -0.85, 0.2),
    legL: l(0.65, -0.75, 0.2, 0.05, -1, 0),
    legR: l(-0.55, -0.82, 0.2, -0.4, -0.92, 0),
  }),
  [POSE.OVERHEAD]: seen({
    fist: true,
    armL: l(0.65, 0.75, 0, -0.3, 1, 0),
    armR: l(-0.65, 0.75, 0, 0.3, 1, 0),
    legL: l(0.3, -0.95, 0, 0.15, -1, 0),
    legR: l(-0.3, -0.95, 0, -0.15, -1, 0),
  }),
  [POSE.HANG]: seen({
    fist: true,
    yaw: 80,
    armL: l(0.7, 0.7, 0, -0.05, 1, 0),
    armR: l(-0.7, 0.7, 0, 0.05, 1, 0),
    legL: l(0.18, -0.95, 0.2, -0.05, -1, -0.1),
    legR: l(-0.1, -1, 0, -0.2, -0.95, 0),
  }),
  [POSE.CLING]: seen({
    fist: true,
    tilt: 5,
    yaw: 75,
    armL: l(1, 0.05, 0.2, -0.3, -0.7, 0.65),
    armR: l(-1, 0.05, 0.2, 0.3, -0.7, 0.65),
    legL: l(0.75, -0.3, 0.55, 0.45, -0.9, 0),
    legR: l(-0.1, -1, 0, -0.05, -1, 0),
  }),
  [POSE.BACK]: seen({ fist: true, armL: outL, armR: outR, legL: legL, legR: legR, yaw: -80 }),
};

const wideR = l(0.55, -0.82, 0, 0, -1, 0.1);
const wideL = l(-0.55, -0.82, 0, -0.45, -0.9, 0);
const guard = l(-0.55, -0.8, 0.2, 0.8, 0.35, 0.3);
const squatR = l(0.75, -0.6, 0.3, -0.05, -1, 0);
const squatL = l(-0.75, -0.6, 0.3, -0.15, -1, 0);
const punch = l(1, 0.02, 0, 1, 0.02, 0);

/** Pictures the match and the map use between moves: blows, carrying, the ropes, a weapon in hand. */
const WORK: Partial<Record<number, Pose>> = {
  [POSE.STRIKE]: seen({ fist: true, tilt: 10, armL: punch, armR: guard, legL: wideR, legR: wideL, yaw: 62 }),
  [POSE.HOOK]: seen({
    fist: true,
    tilt: 14,
    armL: l(0.9, -0.15, 0.3, 1, 0.1, -0.2),
    armR: guard,
    legL: wideR,
    legR: wideL,
    yaw: 62,
  }),
  [POSE.REACH]: seen({
    tilt: 32,
    armL: l(0.6, -0.7, 0.2, 1, -0.15, 0),
    armR: l(0.35, -0.8, 0.45, 0.95, 0.05, 0.1),
    legL: wideR,
    legR: wideL,
    yaw: 40,
  }),
  [POSE.WAIST_LOCK]: seen({
    fist: true,
    tilt: 10,
    armL: l(0.3, -0.9, 0.1, 0.5, 0.1, 0.8),
    armR: l(-0.35, -0.85, 0.3, 0.9, 0.2, 0.4),
    legL: wideR,
    legR: wideL,
    yaw: 62,
  }),
  [POSE.HEADLOCK]: seen({
    fist: true,
    tilt: 16,
    armL: l(0.6, -0.65, 0.4, -0.7, -0.05, 0.6),
    armR: l(-0.3, -0.8, 0.45, 0.9, 0.15, 0.4),
    legL: wideR,
    legR: wideL,
    yaw: 62,
  }),
  [POSE.SPOT]: seen({
    tilt: 8,
    armL: l(0.45, -0.85, 0.2, 1, 0.1, 0.1),
    armR: l(-0.2, -0.9, 0.35, 0.95, 0.2, 0.3),
    legL: wideR,
    legR: wideL,
    yaw: 62,
  }),
  [POSE.KICK]: seen({
    fist: true,
    tilt: -16,
    armL: l(0.5, -0.8, 0.2, 0.6, 0.6, 0.3),
    armR: guard,
    legL: l(1, 0.05, 0, 1, 0.3, 0),
    legR: l(-0.1, -1, 0, 0, -1, 0),
    yaw: 55,
  }),
  [POSE.CLOTHESLINE]: seen({
    tilt: 10,
    armL: punch,
    armR: l(-0.7, -0.6, 0.2, -0.35, -0.95, 0.1),
    legL: l(0.7, -0.7, 0, 0.2, -1, 0),
    legR: l(-0.55, -0.82, 0, -0.9, -0.45, 0),
    yaw: 55,
  }),
  [POSE.WIND_UP]: seen({
    fist: true,
    tilt: -6,
    armL: l(-0.3, -0.4, 0.85, -0.9, 0.45, 0.1),
    armR: l(-0.95, -0.2, 0.1, 0.1, 1, 0),
    legL: wideR,
    legR: wideL,
    yaw: 62,
  }),
  [POSE.SWING]: seen({
    fist: true,
    tilt: 18,
    armL: l(0.85, -0.2, 0.1, 1, -0.1, 0),
    armR: l(0.4, -0.55, 0.7, 1, 0.05, -0.1),
    legL: wideR,
    legR: wideL,
    yaw: 55,
  }),
  [POSE.HEAVE]: seen({
    tilt: 20,
    armL: l(0.9, 0.25, 0.1, 0.25, 1, 0),
    armR: l(0.4, 0.45, 0.75, 0.75, 0.7, 0),
    legL: squatR,
    legR: squatL,
    yaw: 50,
  }),
  [POSE.DRINK]: seen({
    nod: -25,
    armL: l(0.85, -0.35, 0.35, -0.55, 0.85, 0.2),
    armR: l(-0.7, -0.7, 0, 0.6, -0.75, 0.3),
    legL: legR,
    legR: legL,
    yaw: 68,
  }),
  [POSE.SIT]: seen({
    tilt: -28,
    armL: l(0.55, -0.65, 0.3, 0.95, -0.25, 0),
    armR: l(-0.55, -0.85, 0.1, -0.15, -1, 0),
    legL: l(0.8, 0.45, 0.2, 0.6, -0.8, 0),
    legR: l(1, -0.05, 0.1, 1, -0.12, 0),
    yaw: 55,
  }),
  [POSE.AIRBORNE]: seen({
    armL: l(0.45, -0.9, 0.2, 0.7, -0.7, 0),
    armR: l(0.3, -0.9, 0.4, 0.55, -0.8, 0.2),
    legL: l(-1, -0.1, 0.1, -0.85, -0.5, 0),
    legR: l(-0.9, -0.35, 0.3, -0.7, -0.7, 0),
    roll: -82,
    yaw: 150,
    lift: 0.4,
  }),
  [POSE.THROWN]: seen({
    armL: l(0.3, 0.95, 0.2, 0.7, 0.6, 0),
    armR: l(-0.8, 0.55, 0.2, -0.2, 1, 0),
    legL: l(0.95, 0.3, 0.1, 0.7, 0.7, 0),
    legR: l(1, -0.2, 0.2, 0.75, -0.6, 0),
    roll: 65,
    yaw: 40,
    lift: 0.4,
  }),
};

export function stillFor(frame: number): Pose | undefined {
  const step = (first: number) => (frame >= first && frame < first + WALK_STEPS ? frame - first : -1);
  if (step(POSE.CYCLE) >= 0) return walk(step(POSE.CYCLE));
  if (step(POSE.RUN) >= 0) return run(step(POSE.RUN));
  if (step(POSE.TAP) >= 0) return tap(step(POSE.TAP));
  if (frame === POSE.WALK_1) return walk(0);
  if (frame === POSE.WALK_2) return run(0);
  return STILLS[frame] ?? WORK[frame];
}
