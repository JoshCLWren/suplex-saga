/** Joins like readings over time into findings and counts. Deterministic: stable order, rounded numbers. */
import {
  CHECKS,
  SEVERITY,
  emptyCounts,
  type Check,
  type Counts,
  type Finding,
  type MoveReport,
  type Sample,
} from './preflightTypes';
import type { Role } from '../../src/data/moveFile/sample';

const round = (n: number | undefined) => (n === undefined ? undefined : Math.round(n * 10000) / 10000);
const OUTCOMES = ['hit', 'miss', 'blocked'];

export function join(move: string, samples: readonly Sample[], models: Record<Role, string>): Finding[] {
  const groups = new Map<string, Finding>();
  for (const s of samples) {
    if (s.verdict === 'pass') continue;
    const key = [s.check, s.verdict, s.outcome, s.role, s.part, s.reason].join('|');
    const at = groups.get(key);
    if (!at) {
      groups.set(key, {
        check: s.check,
        verdict: s.verdict,
        severity: SEVERITY[s.verdict],
        move,
        outcome: s.outcome,
        ...(s.role ? { actor: s.role, model: models[s.role] } : {}),
        ...(s.part ? { part: s.part } : {}),
        ...(s.frame ? { frame: s.frame } : {}),
        ...(s.seconds === undefined ? {} : { seconds: round(s.seconds), lastSeconds: round(s.seconds) }),
        samples: 1,
        reason: s.reason,
        ...(s.measured === undefined ? {} : { measured: round(s.measured), limit: round(s.limit), unit: s.unit }),
      });
      continue;
    }
    at.samples++;
    if (s.seconds !== undefined) at.lastSeconds = round(s.seconds);
    // The worst reading is the one furthest past its limit.
    if (
      s.measured !== undefined &&
      (at.measured === undefined || s.measured - (s.limit ?? 0) > at.measured - (at.limit ?? 0))
    ) {
      Object.assign(at, { measured: round(s.measured), limit: round(s.limit) });
      if (s.frame !== undefined && s.seconds !== undefined) at.worst = { frame: s.frame, seconds: round(s.seconds)! };
    }
  }
  const rank = (f: Finding) => OUTCOMES.indexOf(f.outcome);
  return [...groups.values()].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.seconds ?? -1) - (b.seconds ?? -1) ||
      CHECKS.indexOf(a.check) - CHECKS.indexOf(b.check) ||
      String(a.actor).localeCompare(String(b.actor)) ||
      String(a.part).localeCompare(String(b.part))
  );
}

export function count(samples: readonly Sample[]): { counts: Counts; coverage: Record<Check, Counts> } {
  const counts = emptyCounts();
  const coverage = Object.fromEntries(CHECKS.map((c) => [c, emptyCounts()])) as Record<Check, Counts>;
  for (const s of samples) {
    counts[s.verdict]++;
    coverage[s.check][s.verdict]++;
  }
  return { counts, coverage };
}

export function report(
  base: Omit<MoveReport, 'status' | 'counts' | 'coverage' | 'findings'>,
  samples: readonly Sample[]
): MoveReport {
  const { counts, coverage } = count(samples);
  const models = { attacker: base.models.attacker.id, defender: base.models.defender.id };
  return {
    ...base,
    status: counts.fail ? 'fail' : 'no-failures',
    counts,
    coverage,
    findings: join(base.move, samples, models),
  };
}
