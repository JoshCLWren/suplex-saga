/** Support judgements the preflight adds to the existing ground checker: a downed body at rest, and declared airborne spans. */
import type { Result } from '../../src/data/moveFile/move';
import type { Role } from '../../src/data/moveFile/sample';
import { groundSample } from './groundSample';
import { checkResting, type GroundLimits, type Plant } from './groundSupport';
import type { PhysicalModel } from './physicalModel';
import type { Sample } from './preflightTypes';

/** An author's statement that a role is in the air on purpose between two times, with the reason. */
export interface Airborne {
  role: Role;
  from: number;
  to: number;
  reason: string;
}
export const airborneAt = (spans: readonly Airborne[] | undefined, role: Role, seconds: number) =>
  spans?.find((s) => s.role === role && seconds >= s.from - 1e-9 && seconds <= s.to + 1e-9);

/** How far the carrying site of a downed body may sit above the mat, in metres, before the body counts as floating.
 * 7 cm: the physical check's own contact tolerance (`defaults.contactTolerance`), so resting support is never stricter
 * than the mesh-to-mesh contact check. A test keeps the two equal. Advisory: a visual approval wobble, not a law. */
export const FLOAT_TOLERANCE_M = 0.07;
/** How far any resting site may sink below the mat, in metres, before the body counts as sinking through it.
 * 3 cm: the physical check's own floor tolerance (`defaults.floorTolerance`). A test keeps the two equal. */
export const SINK_TOLERANCE_M = 0.03;
/** Drift of a planted foot, in metres, between samples of one continuous plant: the settle distance `plants.ts` uses. */
export const PLANT_DRIFT_M = 0.05;

/** Where a body can rest: upper back, head, pelvis, either heel or either knee. Which is down is not authored, so the
 * torso sites carry the gap rule (or hands and knees together, for a body on all fours) and the rest are checked for sinking. */
export const RESTING: readonly Plant[] = [
  'back',
  'head',
  'hip',
  'left_heel',
  'right_heel',
  'left_knee',
  'right_knee',
  'left_hand',
  'right_hand',
];

/** The authored ending "down" is the declaration: some resting site must be on the mat, and none may sink through it. */
export function restingSample(
  model: PhysicalModel,
  result: Result,
  role: Role,
  limits: GroundLimits = restingLimits(undefined)
): Sample[] {
  const last = result.poses.at(-1)!;
  const at = { outcome: result.id, role, frame: last.id, seconds: last.seconds, check: 'support' as const };
  try {
    const sample = groundSample(model, role, last.seconds, { phase: 'resting', plants: RESTING, touch: 'any' });
    const { failures } = checkResting(sample, limits);
    if (!failures.length) return [{ ...at, verdict: 'pass', reason: 'The torso rests on the mat' }];
    return failures.map((f) => ({
      ...at,
      verdict: 'fail' as const,
      part: f.site,
      reason:
        f.rule === 'gap'
          ? 'Downed body floats: back, head and hip are above the mat, and hands and knees are not both down'
          : 'Downed body sinks through the mat at a resting site',
      measured: f.metres,
      limit: f.limit,
      unit: 'metres' as const,
    }));
  } catch (error) {
    return [{ ...at, verdict: 'unknown', reason: error instanceof Error ? error.message : String(error) }];
  }
}

/** The ground checker rejects Infinity, so "no speed limit" is a huge finite one. No human motion budget has been ruled;
 * the step rule would only flag fast moves, so the preflight leaves it off. */
export const NO_SPEED_LIMIT = 1e9;

/** The ground limits with the resting gap and sink limits named above; the rest come from the caller's limits. */
export function restingLimits(base: GroundLimits | undefined): GroundLimits {
  return {
    rootSpeed: 1e9,
    jointSpeed: 1e9,
    drift: PLANT_DRIFT_M,
    ...base,
    gap: FLOAT_TOLERANCE_M,
    penetration: SINK_TOLERANCE_M,
  };
}
