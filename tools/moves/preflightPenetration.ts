/** Preflight reading of inter-actor mesh intersection at one sampled time (#1055 gate). Calls measurePenetration. */
import type { Move, Result } from '../../src/data/moveFile/move';
import type { Role } from '../../src/data/moveFile/sample';
import { bodyOf, measureFast } from './fastPenetration';
import { measureNative } from './nativePenetration';
import { PENETRATION_TOLERANCE_M, type DeclaredContact } from './penetration';
import type { PhysicalModel } from './physicalModel';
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

let native = false;
/** Screen with the native process instead of the TypeScript reading. Only `move:solve` turns this on; the gate never does. */
export const useNativePenetration = (on: boolean) => {
  native = on;
};

export function penetrationSamples(
  _move: Move,
  result: Result,
  models: Record<Role, { physical: PhysicalModel }>,
  at: { frame: string; seconds: number }
): Sample[] {
  const base = { check: 'penetration' as const, outcome: result.id, frame: at.frame, seconds: at.seconds };
  const declared = declaredAt(result, at.seconds);
  let reading;
  if (native) reading = measureNative(models.attacker.physical.meshes, models.defender.physical.meshes, declared);
  else {
    const a = bodyOf(models.attacker.physical.meshes),
      d = bodyOf(models.defender.physical.meshes);
    a.update();
    d.update();
    reading = measureFast(a, d, declared);
  }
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
        ...(r.separation ? { separation: r.separation } : {}),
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
