import { length, REACH_EPSILON, sub } from '../../src/data/moveFile/vec';
import type { PlantSolve } from '../../src/scenes/three/fromFile/limbs';

/** All lengths in world metres. A clamp inside the contact tolerance still gets a finding. */
export function plantReach(solve: PlantSolve | undefined, tolerance: number) {
  if (!solve) return { status: 'unknown', reason: 'Rig solve unavailable' } as const;
  const { root, upper, lower, requested, solved } = solve;
  if (
    ![root, requested, solved].every((p) => p?.length === 3 && p.every(Number.isFinite)) ||
    ![upper, lower].every((n) => Number.isFinite(n) && n > REACH_EPSILON) ||
    !Number.isFinite(tolerance) ||
    tolerance < 0
  )
    return { status: 'unknown', reason: 'Invalid endpoint, segment length or tolerance' } as const;
  const distance = length(sub(requested, root));
  const min = Math.abs(upper - lower) + REACH_EPSILON,
    max = upper + lower - REACH_EPSILON;
  const clamp = distance < min ? 'inner' : distance > max ? 'outer' : 'none';
  const residual = Math.max(min - distance, distance - max, 0);
  const metres = length(sub(requested, solved));
  const status = Math.max(metres, residual) > tolerance ? 'fail' : clamp === 'none' ? 'pass' : 'unknown';
  return {
    status,
    metres,
    toleranceMetres: tolerance,
    reach: { ...solve, distance, min, max, clamp, residual },
    reason: clamp === 'none' ? 'Solved endpoint versus request' : `Two-bone ${clamp} reach clamp`,
  } as const;
}
