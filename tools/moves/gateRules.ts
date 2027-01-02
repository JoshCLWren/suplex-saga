/**
 * The collision gate: which preflight findings block a new or changed move. Pure over a preflight report and the move
 * JSON. It adds no geometry and no tolerance; it only decides what a finding is worth.
 *
 * Blocks: a failure in BLOCKING, and any unknown in required evidence. Everything else is reported, never hidden.
 * Josh's Jan 1 ruling: unknown required evidence blocks; existing moves are not failed retroactively, so the caller
 * gates only files that are new or changed against a base.
 */
import type { Move, Result } from '../../src/data/moveFile/move';
import type { Check, Finding, MoveReport } from './preflightTypes';

/** A failure in these checks blocks. guard, hinge and same-body overlap (collision) stay advisory: the repo has no
 * ruling on them yet and 24-32 of the 52 posed moves fail guard or hinge on a reading nobody has confirmed. */
export const BLOCKING: readonly Check[] = ['schema', 'penetration', 'floor', 'ending', 'contact', 'reach', 'support'];
/** Evidence that must exist at every sample: an unknown here blocks. Support is required only where the move holds a
 * body on the mat: see requiredSupportFrames. */
export const REQUIRED: readonly Check[] = ['schema', 'penetration', 'floor'];

export interface Blocker {
  kind: 'failure' | 'unknown-required-evidence';
  check: Check;
  outcome: string;
  actor?: string;
  part?: string;
  frame?: string;
  seconds?: number;
  reason: string;
  /** Depth or gap in metres, with its limit, when the check measured one. */
  measured?: number;
  limit?: number;
  /** Where the worst reading was, when it differs from the first frame. */
  worst?: { frame: string; seconds: number };
}
export interface Judgement {
  status: 'pass' | 'block';
  blockers: Blocker[];
  /** Findings reported but not blocking, by check. */
  advisory: Partial<Record<Check, number>>;
}

/** Poses that carry a grounded hold or a resting endpoint of this result: its held pose, and its last pose when either
 * man ends down. Support must be known there. */
export function requiredSupportFrames(result: Result): Set<string> {
  const ids = new Set<string>();
  if (result.heldPose) ids.add(result.heldPose);
  if ((result.attackerEnds === 'down' || result.defenderEnds === 'down') && result.poses.length)
    ids.add(result.poses[result.poses.length - 1].id);
  return ids;
}

const frameIds = (frame?: string) => (frame ? frame.split(' → ') : []);
function blocker(kind: Blocker['kind'], f: Finding): Blocker {
  return {
    kind,
    check: f.check,
    outcome: f.outcome,
    ...(f.actor ? { actor: f.actor } : {}),
    ...(f.part ? { part: f.part } : {}),
    ...(f.frame ? { frame: f.frame } : {}),
    ...(f.seconds === undefined ? {} : { seconds: f.seconds }),
    reason: f.reason,
    ...(f.measured === undefined ? {} : { measured: f.measured, limit: f.limit }),
    ...(f.worst ? { worst: f.worst } : {}),
  };
}

export function judge(report: MoveReport, move: Move | undefined): Judgement {
  const blockers: Blocker[] = [];
  const advisory: Judgement['advisory'] = {};
  const results = new Map((move?.results ?? []).map((r) => [r.id as string, r]));
  for (const f of report.findings) {
    if (f.verdict === 'fail' && BLOCKING.includes(f.check)) blockers.push(blocker('failure', f));
    else if (f.verdict === 'unknown' && REQUIRED.includes(f.check))
      blockers.push(blocker('unknown-required-evidence', f));
    else if (f.verdict === 'unknown' && f.check === 'support') {
      const need = results.has(f.outcome) ? requiredSupportFrames(results.get(f.outcome)!) : new Set<string>();
      if (!move || f.outcome === 'file' || frameIds(f.frame).some((id) => need.has(id)))
        blockers.push(blocker('unknown-required-evidence', f));
      else advisory.support = (advisory.support ?? 0) + 1;
    } else if (f.verdict !== 'exempt') advisory[f.check] = (advisory[f.check] ?? 0) + 1;
  }
  // No readings at all (every sample skipped) is missing evidence too, not a clean bill.
  const c = report.coverage.penetration;
  if ((move?.results ?? []).some((r) => r.poses.length) && c.pass + c.fail + c.exempt + c.unknown === 0)
    blockers.push({
      kind: 'unknown-required-evidence',
      check: 'penetration',
      outcome: 'file',
      reason: 'No penetration reading exists for this move',
    });
  return { status: blockers.length ? 'block' : 'pass', blockers, advisory };
}
