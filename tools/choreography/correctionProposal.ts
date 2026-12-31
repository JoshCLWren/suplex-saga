/** Domain-neutral dry-run: a solved contact candidate is never applied by this function. */
import {
  solveContacts,
  type ContactProblem,
  type ContactSolution,
  type Controls,
} from '../../src/choreography/contactSolver';
export type CorrectionProposal<T> = {
  applied: false;
  requiresAuthorAcceptance: true;
  solution: ContactSolution;
} & ({ status: 'candidate'; candidate: T } | { status: 'unmet' | 'unknown' | 'unchanged'; reason: string });
export function dryRunCorrection<T>(
  problem: ContactProblem,
  materialize: (controls: Controls) => T | undefined
): CorrectionProposal<T> {
  const solution = solveContacts(problem);
  const common = { applied: false as const, requiresAuthorAcceptance: true as const, solution };
  if (solution.status !== 'satisfied')
    return {
      ...common,
      status: solution.status,
      reason: 'Required contact residuals unresolved within the declared search bounds.',
    };
  if (problem.controls.every((c) => solution.controls.get(c.id) === c.initial))
    return { ...common, status: 'unchanged', reason: 'Initial controls satisfy required contacts; no edit proposed.' };
  try {
    const candidate = materialize(solution.controls);
    return candidate === undefined
      ? { ...common, status: 'unknown', reason: 'Could not materialize a source-safe candidate.' }
      : { ...common, status: 'candidate', candidate };
  } catch (error) {
    return { ...common, status: 'unknown', reason: 'Candidate rejected by source adapter: ' + String(error) };
  }
}
