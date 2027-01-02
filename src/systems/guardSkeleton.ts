/**
 * The guard elbow check on a solved skeleton (#1022): joint positions read from the posed model, not the limb
 * directions that were asked for. The torso frame comes from the actual pelvis, neck and shoulder joints.
 * Anything missing or degenerate is `unknown`, never a pass. Advisory: nothing here changes a pose.
 */
import {
  ALLOWED_REASON,
  envelopeOf,
  findBreaches,
  type ArmMeasurement,
  type Envelope,
  type GuardContext,
  type GuardVerdict,
  type Side,
  type Triple,
} from './guardValidator';

/** World positions of the bones that are read, by bone name. Absent or non-finite means the joint is missing. */
export type Joints = Readonly<Record<string, Triple | undefined>>;

export const TORSO_JOINTS = ['pelvis', 'neck_01', 'upperarm_l', 'upperarm_r'] as const;
export const ARM_JOINTS = {
  left: ['upperarm_l', 'lowerarm_l', 'hand_l'],
  right: ['upperarm_r', 'lowerarm_r', 'hand_r'],
} as const;

/**
 * Smallest sine of the angle between the spine axis and the shoulder line for them to be called a torso. Below
 * 0.5 (30 degrees) the two joints lines are nearly one line and the sideways direction is not defined.
 */
export const MIN_TORSO_SINE = 0.5;
/** Bones shorter than this, in the model's own units, are treated as collapsed rather than measured. */
export const MIN_BONE = 1e-4;

export interface TorsoFrame {
  /** Midpoint of the two shoulder joints. */
  origin: Triple;
  up: Triple;
  /** The man's right. */
  right: Triple;
  forward: Triple;
  /** Half the distance between the shoulder joints, along `right`. */
  halfShoulder: number;
}

export type Solved<T> = { ok: true; value: T } | { ok: false; reasons: string[] };
export type SolvedVerdict = GuardVerdict | { status: 'unknown'; reasons: string[] };

const sub = (a: Triple, b: Triple): Triple => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Triple, b: Triple) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: Triple) => Math.hypot(...a);
const cross = (a: Triple, b: Triple): Triple => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const along = (v: Triple, n: number): Triple => [v[0] / n, v[1] / n, v[2] / n];
const DEG = 180 / Math.PI;
const finite = (p: Triple | undefined): p is Triple => !!p && p.length === 3 && p.every(Number.isFinite);

function missing(joints: Joints, names: readonly string[]): string[] {
  return names.filter((name) => !finite(joints[name])).map((name) => `joint ${name} is missing or not a number`);
}

/** Up from pelvis to neck, right from the left shoulder to the right, forward up x right (his own +x in the bind pose). */
export function torsoFrame(joints: Joints): Solved<TorsoFrame> {
  const absent = missing(joints, TORSO_JOINTS);
  if (absent.length) return { ok: false, reasons: absent };
  const [pelvis, neck, left, right] = TORSO_JOINTS.map((name) => joints[name] as Triple);
  const spine = sub(neck, pelvis);
  const line = sub(right, left);
  const spineLen = len(spine);
  const lineLen = len(line);
  if (spineLen < MIN_BONE) return { ok: false, reasons: ['pelvis and neck are at the same place'] };
  if (lineLen < MIN_BONE) return { ok: false, reasons: ['the two shoulder joints are at the same place'] };
  const up = along(spine, spineLen);
  const sine = len(cross(up, along(line, lineLen)));
  if (sine < MIN_TORSO_SINE)
    return { ok: false, reasons: [`spine and shoulder line are nearly parallel (sine ${sine.toFixed(2)})`] };
  const across = dot(line, up);
  const flat: Triple = [line[0] - up[0] * across, line[1] - up[1] * across, line[2] - up[2] * across];
  const sideways = along(flat, len(flat));
  const origin: Triple = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2, (left[2] + right[2]) / 2];
  return {
    ok: true,
    value: {
      origin,
      up,
      right: sideways,
      forward: cross(up, sideways),
      halfShoulder: Math.abs(dot(line, sideways)) / 2,
    },
  };
}

function measureSide(frame: TorsoFrame, joints: Joints, side: Side): Solved<ArmMeasurement> {
  const names = ARM_JOINTS[side];
  const absent = missing(joints, names);
  if (absent.length) return { ok: false, reasons: absent.map((r) => `${side} arm: ${r}`) };
  const [shoulder, elbow, wrist] = names.map((name) => joints[name] as Triple);
  const upper = sub(elbow, shoulder);
  const fore = sub(wrist, elbow);
  const upperLen = len(upper);
  const foreLen = len(fore);
  if (upperLen < MIN_BONE || foreLen < MIN_BONE)
    return { ok: false, reasons: [`${side} arm: a bone has collapsed to a point`] };
  const out = side === 'right' ? 1 : -1;
  const local = (v: Triple): Triple => [dot(v, frame.forward), dot(v, frame.up), out * dot(v, frame.right)];
  const [forward, up] = local(upper);
  const toWrist = local(sub(wrist, shoulder));
  const clamp = (x: number) => Math.max(-1, Math.min(1, x));
  return {
    ok: true,
    value: {
      side,
      elbow: {
        forward: forward / upperLen,
        up: up / upperLen,
        spread: (out * dot(sub(elbow, frame.origin), frame.right)) / frame.halfShoulder,
      },
      wrist: [toWrist[0] / upperLen, toWrist[1] / upperLen, toWrist[2] / upperLen],
      shoulderAngle: Math.acos(clamp(-up / upperLen)) * DEG,
      elbowAngle: Math.acos(clamp(dot(upper, fore) / (upperLen * foreLen))) * DEG,
    },
  };
}

/** Both arms measured in the frame of the actual torso. Any missing or degenerate part makes the whole reading unknown. */
export function measureSolved(joints: Joints): Solved<ArmMeasurement[]> {
  const frame = torsoFrame(joints);
  if (!frame.ok) return frame;
  const arms = (['left', 'right'] as const).map((side) => measureSide(frame.value, joints, side));
  const reasons = arms.flatMap((arm) => (arm.ok ? [] : arm.reasons));
  if (reasons.length) return { ok: false, reasons };
  return { ok: true, value: arms.map((arm) => (arm as { value: ArmMeasurement }).value) };
}

/** The envelope of the approved guard as solved on one model. Unknown if any approved reading is unknown. */
export function solvedEnvelope(approved: readonly Joints[]): Solved<Envelope> {
  if (!approved.length) return { ok: false, reasons: ['no approved guard was solved'] };
  const readings = approved.map(measureSolved);
  const reasons = readings.flatMap((r) => (r.ok ? [] : r.reasons));
  if (reasons.length) return { ok: false, reasons: [...new Set(reasons)] };
  return { ok: true, value: envelopeOf(readings.flatMap((r) => (r.ok ? r.value : []))) };
}

/** Judges a neutral guard on the solved skeleton. Other contexts are measured and allowed; missing geometry is unknown. */
export function checkSolved(joints: Joints, context: GuardContext, envelope: Solved<Envelope>): SolvedVerdict {
  const measured = measureSolved(joints);
  if (!measured.ok) return { status: 'unknown', reasons: measured.reasons };
  const measurements = measured.value;
  if (context !== 'neutral') return { status: 'allowed', measurements, reason: ALLOWED_REASON[context] };
  if (!envelope.ok) return { status: 'unknown', reasons: ['no approved envelope: ' + envelope.reasons.join('; ')] };
  const breaches = findBreaches(measurements, envelope.value);
  return breaches.length ? { status: 'fail', measurements, breaches } : { status: 'pass', measurements };
}
