/** The before and after of a solve, read from the gate's own reports: per casting and check, how many readings fail
 * and the deepest one. Text for a person; the JSON is the record. */
import type { Judgement } from './gateRules';
import type { Scene } from './solveCost';
import type { Applied, Solved } from './solveMove';
import type { Check, MoveReport } from './preflightTypes';

export interface CheckRow {
  check: Check;
  /** Failing findings (joined readings) and the largest measured value among them, in metres. */
  fails: number;
  worst: number;
  limit: number;
}
export interface CastingRow {
  attacker: string;
  defender: string;
  status: 'pass' | 'block';
  blockers: number;
  rows: CheckRow[];
}
export interface Comparison {
  move: string;
  solvedFile: string;
  outcomes: string[];
  shifts: Solved['shifts'];
  applied: Applied[];
  stuck: string[];
  before?: CastingRow[];
  after?: CastingRow[];
}

const CHECKS: Check[] = ['penetration', 'floor', 'support', 'contact', 'reach', 'ending'];
export function beforeAfter(runs: { report: MoveReport; verdict: Judgement }[], scene: Scene): CastingRow[] {
  return runs.map(({ report, verdict }, i) => ({
    attacker: scene.castings[i].ids.attacker,
    defender: scene.castings[i].ids.defender,
    status: verdict.status,
    blockers: verdict.blockers.length,
    rows: CHECKS.map((check) => {
      const fails = report.findings.filter((f) => f.check === check && f.verdict === 'fail');
      return {
        check,
        fails: fails.length,
        worst: Math.max(0, ...fails.map((f) => f.measured ?? 0)),
        limit: fails.find((f) => f.limit !== undefined)?.limit ?? 0,
      };
    }),
  }));
}

const cm = (m: number) => `${(m * 100).toFixed(1)} cm`;
export function formatComparison(c: Comparison): string {
  const out = [`move:solve ${c.move} -> ${c.solvedFile} (${c.outcomes.join(', ')})`];
  out.push(
    `${c.applied.length} accepted edits, ${c.shifts.length} numbers changed; largest shift ${cm(Math.max(0, ...c.shifts.map((s) => Math.abs(s.total))))}`
  );
  if (c.before && c.after)
    c.before.forEach((b, i) => {
      const a = c.after![i];
      out.push(
        `${b.attacker} on ${b.defender}: gate ${b.status} (${b.blockers} blockers) -> ${a.status} (${a.blockers})`
      );
      b.rows.forEach((row, k) => {
        const n = a.rows[k];
        if (row.fails || n.fails)
          out.push(
            `  ${row.check.padEnd(11)} ${String(row.fails).padStart(3)} failing, worst ${cm(row.worst)} -> ${String(n.fails).padStart(3)} failing, worst ${cm(n.worst)} (limit ${cm(row.limit || n.limit)})`
          );
      });
    });
  for (const s of c.stuck) out.push(`stuck: ${s}`);
  return out.join('\n');
}
