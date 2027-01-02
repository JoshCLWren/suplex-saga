/** Preflight reading of inter-actor mesh intersection at one sampled time (#1055 gate). Calls measurePenetration. */
import type { Move, Result } from '../../src/data/moveFile/move';
import type { Role } from '../../src/data/moveFile/sample';
import { measurePenetration, PENETRATION_TOLERANCE_M, type DeclaredContact } from './penetration';
import type { PhysicalModel } from './physicalModel';
import { geometrySample } from './physicalRegions';
import type { Sample } from './preflightTypes';

/** Body-to-body contacts the move declares that are in force at `seconds` (from their first pose to their last). */
export function declaredAt(result: Result, seconds: number): DeclaredContact[] {
  const time = (id: string) => result.poses.find((p) => p.id === id)?.seconds;
  const out: DeclaredContact[] = [];
  for (const c of result.contacts ?? []) {
    if (c.against.kind !== 'body') continue;
    const from = time(c.fromPose),
      to = time(c.toPose);
    if (from === undefined || to === undefined || seconds < from || seconds > to) continue;
    out.push({ id: c.id, role: c.who, part: c.part, otherRole: c.against.who, otherPart: c.against.part });
  }
  return out;
}

export function penetrationSamples(
  _move: Move,
  result: Result,
  models: Record<Role, { physical: PhysicalModel }>,
  at: { frame: string; seconds: number }
): Sample[] {
  const base = { check: 'penetration' as const, outcome: result.id, frame: at.frame, seconds: at.seconds };
  const reading = measurePenetration(
    {
      attacker: geometrySample(models.attacker.physical.meshes, true, true),
      defender: geometrySample(models.defender.physical.meshes, true, true),
    },
    declaredAt(result, at.seconds)
  );
  const out: Sample[] = [];
  // An exhausted budget still reports the crossings it found: they can fail a move, and the unknown blocks it anyway.
  if (reading.status === 'unknown') out.push({ ...base, verdict: 'unknown', reason: reading.reason });
  for (const r of reading.status === 'unknown' ? (reading.partial ?? []) : reading.regions) {
    const where = { ...base, role: 'attacker' as const, part: `attacker.${r.attacker} × defender.${r.defender}` };
    const declared = r.declared.length > 0;
    if (r.depth > PENETRATION_TOLERANCE_M)
      out.push({
        ...where,
        verdict: 'fail',
        reason: declared
          ? `Declared contact ${r.declared.join(', ')} penetrates past the tolerance`
          : 'Unintended mesh intersection past the tolerance',
        measured: r.depth,
        limit: PENETRATION_TOLERANCE_M,
        unit: 'metres',
      });
    else if (declared)
      out.push({
        ...where,
        verdict: 'exempt',
        reason: `Declared contact ${r.declared.join(', ')} touches within the tolerance`,
        measured: r.depth,
        limit: PENETRATION_TOLERANCE_M,
        unit: 'metres',
      });
  }
  if (reading.status === 'measured' && !out.some((s) => s.verdict === 'fail'))
    out.push({ ...base, verdict: 'pass', reason: 'No intersection deeper than the tolerance' });
  return out;
}
