/** Bounded, deterministic local search over caller-defined kinematic controls. No domain or renderer dependencies. */
export type Point3 = readonly [number, number, number];
export type Controls = ReadonlyMap<string, number>;
export type Anchors = ReadonlyMap<string, Point3>;
export interface Control {
  id: string;
  unit: 'metres' | 'radians' | 'degrees' | 'unitless';
  initial: number;
  min: number;
  max: number;
  step: number;
}
export interface Contact {
  id: string;
  a: string;
  b: string;
  /** All anchors and offsets are in the same caller-provided world frame, in metres. */
  offset?: Point3;
  tolerance: number;
  hard: boolean;
  /** Lower number runs first within hard or soft contacts. Hard always precedes soft. */
  priority: number;
  stiffness: number;
}
export interface ContactResidual {
  id: string;
  status: 'satisfied' | 'unmet' | 'unknown';
  distance?: number;
  delta?: Point3;
  tolerance: number;
  hard: boolean;
}
export interface ContactProblem {
  controls: readonly Control[];
  contacts: readonly Contact[];
  /** Must give the same world anchors for the same controls; unavailable anchors may be omitted. */
  evaluate: (controls: Controls) => Anchors;
  /** Hard upper bound on all evaluations, including the initial state. */
  maxEvaluations: number;
  /** Number of permitted halvings in addition to the initial step (0–52). */
  maxRefinements: number;
}
export interface ContactSolution {
  controls: Controls;
  initial: readonly ContactResidual[];
  residuals: readonly ContactResidual[];
  status: 'satisfied' | 'unmet' | 'unknown';
  stop: 'tolerance' | 'budget' | 'resolution' | 'missing-anchor';
  evaluations: number;
}
function finitePoint(p: Point3 | undefined): p is Point3 {
  return p !== undefined && p.every(Number.isFinite);
}
function validate(p: ContactProblem): void {
  if (
    !Number.isSafeInteger(p.maxEvaluations) ||
    p.maxEvaluations < 1 ||
    !Number.isSafeInteger(p.maxRefinements) ||
    p.maxRefinements < 0 ||
    p.maxRefinements > 52
  )
    throw Error('Invalid contact solve budget');
  const ids = new Set<string>();
  for (const c of p.controls) {
    if (
      !c.id ||
      ids.has(c.id) ||
      ![c.initial, c.min, c.max, c.step].every(Number.isFinite) ||
      c.min > c.initial ||
      c.initial > c.max ||
      c.step <= 0
    )
      throw Error('Invalid or duplicate control ' + c.id);
    ids.add(c.id);
  }
  ids.clear();
  if (!p.contacts.length) throw Error('At least one contact is required');
  for (const c of p.contacts) {
    if (
      !c.id ||
      !c.a ||
      !c.b ||
      ids.has(c.id) ||
      !Number.isFinite(c.priority) ||
      !Number.isFinite(c.tolerance) ||
      c.tolerance < 0 ||
      !Number.isFinite(c.stiffness) ||
      c.stiffness <= 0 ||
      (c.offset && !finitePoint(c.offset))
    )
      throw Error('Invalid or duplicate contact ' + c.id);
    ids.add(c.id);
  }
}
function residuals(contacts: readonly Contact[], anchors: Anchors): ContactResidual[] {
  return contacts.map((c) => {
    const a = anchors.get(c.a),
      b = anchors.get(c.b),
      o = c.offset ?? [0, 0, 0];
    const base = { id: c.id, tolerance: c.tolerance, hard: c.hard };
    if (!finitePoint(a) || !finitePoint(b)) return { ...base, status: 'unknown' };
    const delta: Point3 = [a[0] - b[0] - o[0], a[1] - b[1] - o[1], a[2] - b[2] - o[2]];
    const distance = Math.hypot(...delta);
    if (!Number.isFinite(distance)) return { ...base, status: 'unknown' };
    return { ...base, delta, distance, status: distance <= c.tolerance ? 'satisfied' : 'unmet' };
  });
}
function status(rs: readonly ContactResidual[]): ContactSolution['status'] {
  if (rs.some((r) => r.hard && r.status === 'unknown')) return 'unknown';
  if (rs.some((r) => r.hard && r.status === 'unmet')) return 'unmet';
  return 'satisfied';
}
function score(contacts: readonly Contact[], rs: readonly ContactResidual[]): number[] {
  const ordered = [...new Set(contacts.map((c) => c.priority))].sort((a, b) => a - b);
  // Max violation first, then weighted sum of squared excess. Nonviolating hard anchors may vary within their
  // explicitly supplied tolerance, but can never be traded away for a lower priority objective.
  return [true, false].flatMap((hard) =>
    ordered.flatMap((priority) => {
      const errors = contacts.flatMap((c, i) =>
        c.priority === priority && c.hard === hard
          ? [rs[i].distance === undefined ? Infinity : Math.max(0, rs[i].distance - c.tolerance)]
          : []
      );
      if (!errors.length) return [];
      const total = contacts.reduce((sum, c, i) => {
        if (c.priority !== priority || c.hard !== hard) return sum;
        const d = rs[i].distance;
        return sum + (d === undefined ? Infinity : c.stiffness * Math.max(0, d - c.tolerance) ** 2);
      }, 0);
      return [Math.max(...errors), total];
    })
  );
}
function better(a: number[], b: number[]): boolean {
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    return a[i] < b[i];
  }
  return false;
}
/** Deterministic coordinate pattern search, not a global feasibility proof. No stretch/translation is implicit. */
export function solveContacts(problem: ContactProblem): ContactSolution {
  validate(problem);
  const { contacts } = problem;
  let controls = new Map(problem.controls.map((c) => [c.id, c.initial]));
  let evaluations = 0;
  const evaluate = (trial: Controls) => {
    evaluations++;
    return residuals(contacts, problem.evaluate(trial));
  };
  const initial = evaluate(controls);
  let best = initial,
    cost = score(contacts, best);
  const complete = () => best.every((r) => r.status === 'satisfied');
  const result = (stop: ContactSolution['stop']): ContactSolution => ({
    controls,
    initial,
    residuals: best,
    status: status(best),
    stop,
    evaluations,
  });
  if (status(best) === 'unknown') return result('missing-anchor');
  let refinement = 0;
  while (evaluations < problem.maxEvaluations) {
    if (complete()) return result('tolerance');
    let improved = false;
    for (const c of problem.controls) {
      const from = controls.get(c.id) ?? c.initial;
      const step = c.step / 2 ** refinement;
      for (const sign of [-1, 1]) {
        if (evaluations >= problem.maxEvaluations) return result('budget');
        const value = Math.max(c.min, Math.min(c.max, from + sign * step));
        if (value === from) continue;
        const trial = new Map(controls);
        trial.set(c.id, value);
        const next = evaluate(trial);
        // Missing observations may never replace known hard or soft evidence.
        if (next.some((r, i) => r.status === 'unknown' && best[i].status !== 'unknown')) continue;
        const nextCost = score(contacts, next);
        if (better(nextCost, cost)) {
          controls = trial;
          best = next;
          cost = nextCost;
          improved = true;
        }
        if (complete()) return result('tolerance');
      }
    }
    if (!improved && ++refinement > problem.maxRefinements) return result('resolution');
  }
  return result(complete() ? 'tolerance' : 'budget');
}
