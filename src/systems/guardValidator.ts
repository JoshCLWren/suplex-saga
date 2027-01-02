/**
 * Author-time check that a neutral wrestling guard has its elbows where the approved guard has them (#1022).
 *
 * Pure numbers: no three.js, no browser. It does not change any pose and is not a release gate. It measures
 * each elbow against the torso, not the world, so it does not depend on body yaw, side or the wearer's height.
 * The allowed envelope is measured from the approved grounded guard (`poses/neutral.json` idle and its breath
 * frames) on the same body, never a global angle. Raised arms stay legal wherever a move means them.
 */
import type { Dir, Limb, Pose } from '../scenes/three/poses';

/** Where an arm is measured: the bone lengths of one rig, as read from it (see `proportionsFromRig`). */
export interface ArmProportions {
  /** Shoulder to elbow, metres. */
  upper: number;
  /** Elbow to wrist, metres. */
  fore: number;
  /** Shoulder joint to the body's midline, metres. */
  halfShoulder: number;
}

export type Side = 'left' | 'right';
export type Triple = readonly [number, number, number];

/** Torso-local elbow placement. Forward and up are in upper-arm lengths from the shoulder; up is 0 at shoulder level. */
export interface ElbowPlacement {
  forward: number;
  up: number;
  /** Distance of the elbow from the body's midline, in half shoulder widths (1 = straight below the shoulder). */
  spread: number;
}

export interface ArmMeasurement {
  side: Side;
  elbow: ElbowPlacement;
  /** Wrist from the shoulder in the torso's directions, in upper-arm lengths [forward, up, outward]. */
  wrist: Triple;
  /** Upper arm away from the torso's down direction, degrees. 0 hangs by the side, 90 is level with the shoulder. */
  shoulderAngle: number;
  /** Bend of the elbow, degrees. 0 is a straight arm. */
  elbowAngle: number;
}

export const AXES = ['forward', 'up', 'spread'] as const;
export type Axis = (typeof AXES)[number];
export type Envelope = Record<Axis, { min: number; max: number }>;

/**
 * Tolerance around the approved measurements, in the units of each axis (upper-arm lengths, half shoulder widths).
 * It is the visual-approval wobble around the approved guard, not an anatomical limit: 0.1 of a 0.29 m upper arm
 * is about 3 cm. The fixtures miss the envelope by several times this, so no verdict sits on the edge of it.
 */
export const APPROVAL_SLACK = 0.1;

/** What the pose is for. Only a neutral guard or idle (a standing endpoint that hands back control) is judged. */
export const GUARD_CONTEXTS = [
  'neutral',
  'strike',
  'lift',
  'block',
  'gesture',
  'celebration',
  'recovery',
  'unknown',
] as const;
export type GuardContext = (typeof GUARD_CONTEXTS)[number];

export interface Breach {
  side: Side;
  axis: Axis;
  value: number;
  min: number;
  max: number;
}
export type GuardVerdict =
  | { status: 'pass'; measurements: ArmMeasurement[] }
  | { status: 'fail'; measurements: ArmMeasurement[]; breaches: Breach[] }
  | { status: 'allowed'; measurements: ArmMeasurement[]; reason: string };

const DEG = 180 / Math.PI;
const dot = (a: Triple, b: Triple) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v: Triple): Triple => {
  const n = Math.hypot(...v);
  return [v[0] / n, v[1] / n, v[2] / n];
};

/** Reads the arm's bone lengths from a rig. `at` gives a bone's position, facing +x, his right towards +z. */
export function proportionsFromRig(at: (bone: string) => Triple): ArmProportions {
  const shoulder = at('upperarm_r');
  const elbow = at('lowerarm_r');
  const wrist = at('hand_r');
  const between = (a: Triple, b: Triple) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return { upper: between(shoulder, elbow), fore: between(elbow, wrist), halfShoulder: Math.abs(shoulder[2]) };
}

/**
 * Model-space limb directions are [forward, up, outward]. The trunk tips forward by `lean` degrees about the
 * line across the body, so its own forward and up lean with it; outward is unchanged.
 */
const inTorso = (lean: number, [f, u, o]: Dir): Triple => {
  const c = Math.cos(lean / DEG);
  const s = Math.sin(lean / DEG);
  return [f * c - u * s, f * s + u * c, o];
};

export function measureArm(side: Side, limb: Limb, lean: number, body: ArmProportions): ArmMeasurement {
  const upper = unit(inTorso(lean, limb[0]));
  const fore = unit(inTorso(lean, limb[1]));
  const reach = body.fore / body.upper;
  return {
    side,
    elbow: {
      forward: upper[0],
      up: upper[1],
      spread: (body.halfShoulder + upper[2] * body.upper) / body.halfShoulder,
    },
    wrist: [upper[0] + fore[0] * reach, upper[1] + fore[1] * reach, upper[2] + fore[2] * reach],
    shoulderAngle: Math.acos(Math.max(-1, Math.min(1, -upper[1]))) * DEG,
    elbowAngle: Math.acos(Math.max(-1, Math.min(1, dot(upper, fore)))) * DEG,
  };
}

/** Both arms of a pose, in the torso's own directions. Yaw, roll and the wearer's size play no part. */
export function measureGuard(pose: Pick<Pose, 'armL' | 'armR' | 'lean'>, body: ArmProportions): ArmMeasurement[] {
  return [measureArm('left', pose.armL, pose.lean, body), measureArm('right', pose.armR, pose.lean, body)];
}

/** The range the approved poses measure on this body, widened by `slack`. Both arms count: the side makes no difference. */
export function envelopeFrom(
  approved: readonly Pick<Pose, 'armL' | 'armR' | 'lean'>[],
  body: ArmProportions,
  slack = APPROVAL_SLACK
): Envelope {
  return envelopeOf(
    approved.flatMap((pose) => measureGuard(pose, body)),
    slack
  );
}

/** The same range from arm measurements already taken, for example from a solved skeleton. */
export function envelopeOf(measured: readonly ArmMeasurement[], slack = APPROVAL_SLACK): Envelope {
  if (!measured.length) throw new Error('an envelope needs at least one approved pose');
  const range = (axis: Axis) => {
    const values = measured.map((m) => m.elbow[axis]);
    return { min: Math.min(...values) - slack, max: Math.max(...values) + slack };
  };
  return { forward: range('forward'), up: range('up'), spread: range('spread') };
}

/** Where an approved pose itself sits outside the reference. It is reported as it is; the envelope is never widened to hide it. */
export function referenceProblems(
  approved: Readonly<Record<string, Pick<Pose, 'armL' | 'armR' | 'lean'>>>,
  reference: Envelope,
  body: ArmProportions
): string[] {
  return Object.entries(approved).flatMap(([name, pose]) =>
    findBreaches(measureGuard(pose, body), reference).map(
      (b) =>
        `approved pose ${name}: ${b.side} elbow ${b.axis} ${b.value.toFixed(2)} is outside ${b.min.toFixed(2)}..${b.max.toFixed(2)}`
    )
  );
}

export function findBreaches(measured: readonly ArmMeasurement[], envelope: Envelope): Breach[] {
  return measured.flatMap((m) =>
    AXES.flatMap((axis) => {
      const { min, max } = envelope[axis];
      const value = m.elbow[axis];
      return value < min || value > max ? [{ side: m.side, axis, value, min, max }] : [];
    })
  );
}

export const ALLOWED_REASON: Record<Exclude<GuardContext, 'neutral'>, string> = {
  strike: 'a strike may raise the arms',
  lift: 'a lift or hold may raise the arms',
  block: 'a block may raise the arms',
  gesture: 'a gesture may raise the arms',
  celebration: 'a celebration may raise the arms',
  recovery: 'a get-up foot plant or crouch is a lunge on the way to a guard, not the guard',
  unknown: 'the context is unknown, so the arms are measured but not judged',
};

/** Measures the pose and, for a neutral guard, judges it against the approved envelope. Other contexts are reported, not judged. */
export function checkGuard(
  pose: Pick<Pose, 'armL' | 'armR' | 'lean'>,
  context: GuardContext,
  envelope: Envelope,
  body: ArmProportions
): GuardVerdict {
  const measurements = measureGuard(pose, body);
  if (context !== 'neutral') return { status: 'allowed', measurements, reason: ALLOWED_REASON[context] };
  const found = findBreaches(measurements, envelope);
  return found.length ? { status: 'fail', measurements, breaches: found } : { status: 'pass', measurements };
}
