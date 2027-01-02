/** Shapes of the author-time choreography preflight report. Advisory: nothing here gates a move. */
import type { Result } from '../../src/data/moveFile/move';
import type { Role } from '../../src/data/moveFile/sample';
import type { Judgement } from './gateRules';

export const CHECKS = [
  'schema',
  'collision',
  'penetration',
  'floor',
  'ending',
  'contact',
  'reach',
  'support',
  'hinge',
  'guard',
] as const;
export type Check = (typeof CHECKS)[number];

/** fail: a measured limit was broken. exempt: deliberately not judged, with the rule that says so.
 * unknown: coverage is missing or the geometry could not be resolved. pass is counted, never listed. */
export type Verdict = 'fail' | 'exempt' | 'unknown' | 'pass';
export type Severity = 'error' | 'info' | 'warning';
export const SEVERITY: Record<Exclude<Verdict, 'pass'>, Severity> = {
  fail: 'error',
  unknown: 'warning',
  exempt: 'info',
};

/** One reading at one sampled time, before like readings are joined. */
export interface Sample {
  check: Check;
  verdict: Verdict;
  outcome: Result['id'] | 'file';
  role?: Role;
  part?: string;
  frame?: string;
  seconds?: number;
  reason: string;
  measured?: number;
  limit?: number;
  unit?: 'metres' | 'degrees' | 'upper-arm lengths' | 'half shoulder widths';
  /** Penetration only: the move of the attacker's mesh that takes the deepest crossing vertex out (author-time tools). */
  separation?: readonly [number, number, number];
}

/** Readings of one kind that share move, outcome, actor and part, joined over time. */
export interface Finding {
  check: Check;
  verdict: Exclude<Verdict, 'pass'>;
  severity: Severity;
  move: string;
  outcome: Result['id'] | 'file';
  actor?: Role;
  model?: string;
  part?: string;
  /** First frame and time; the same for a finding at one moment. */
  frame?: string;
  seconds?: number;
  lastSeconds?: number;
  samples: number;
  reason: string;
  /** Where the worst reading was, when it is not the first frame. */
  worst?: { frame: string; seconds: number };
  /** Worst reading among the samples, against its limit. */
  measured?: number;
  limit?: number;
  unit?: Sample['unit'];
}

export type Counts = Record<Verdict, number>;
export interface MoveReport {
  move: string;
  file: string;
  sha256: string;
  models: Record<Role, { id: string; sha256: string }>;
  /** fail: at least one failure. no-failures: none, though unknown coverage may remain; never a proof of a good move. */
  status: 'fail' | 'no-failures';
  counts: Counts;
  coverage: Record<Check, Counts>;
  findings: Finding[];
}
export interface PreflightReport {
  format: 1;
  tool: 'pnpm move:preflight' | 'pnpm move:gate';
  /** false only for a gate run, whose result is a verdict. */
  advisory: boolean;
  options: Record<string, unknown>;
  /** The existing API each check calls. */
  apis: Record<Check, string>;
  status: 'fail' | 'no-failures';
  counts: Counts;
  reports: MoveReport[];
  /** Present for a gate run only. */
  gate?: Gate;
}
export interface GateEntry extends Judgement {
  casting: Record<Role, string>;
  file: string;
}
export interface Gate {
  status: 'pass' | 'block';
  base: string | null;
  castings: Record<Role, string>[];
  rules: Record<string, unknown>;
  moves: GateEntry[];
}

export const APIS: Record<Check, string> = {
  schema: 'readMove (src/data/moveFile/check.ts)',
  collision: 'physicalScan overlap (tools/moves/physicalCheck.ts)',
  penetration: 'measurePenetration (tools/moves/penetration.ts)',
  floor: 'physicalScan floor (tools/moves/physicalCheck.ts)',
  ending: 'physicalScan ending (tools/moves/physicalCheck.ts)',
  contact: 'physicalScan contact (tools/moves/physicalCheck.ts)',
  reach: 'physicalScan reach, plantReach (tools/moves/plantReach.ts)',
  support: 'groundSample + checkGround (tools/moves/groundSample.ts, groundSupport.ts)',
  hinge: 'readHinge (tools/moves/hingeReading.ts)',
  guard: 'checkSolved, solvedEnvelope (src/systems/guardSkeleton.ts)',
};

export const emptyCounts = (): Counts => ({ fail: 0, exempt: 0, unknown: 0, pass: 0 });
