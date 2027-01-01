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

/** Where a body can rest: upper back, head, pelvis, either heel or either knee. Which is down is not authored, so the
 * torso sites carry the gap rule and the heels and knees are checked for sinking. */
export const RESTING: readonly Plant[] = ['back', 'head', 'hip', 'left_heel', 'right_heel', 'left_knee', 'right_knee'];

/** The authored ending "down" is the declaration: some resting site must be on the mat, and none may sink through it. */
export function restingSample(model: PhysicalModel, result: Result, role: Role, limits: GroundLimits): Sample[] {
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
          ? 'Downed body floats: back, head and hip are all above the mat'
          : 'Downed body sinks through the mat at a resting site',
      measured: f.metres,
      limit: f.limit,
      unit: 'metres' as const,
    }));
  } catch (error) {
    return [{ ...at, verdict: 'unknown', reason: error instanceof Error ? error.message : String(error) }];
  }
}
