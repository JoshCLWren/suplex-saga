/** Advisory only: a capsule envelope is padded and not actual skin, gear or a collision plane. */
import type { Capsule } from '../../src/data/moveFile/clipping';
import type { Role } from '../../src/data/moveFile/sample';
import type { Result } from '../../src/data/moveFile/move';

export const FLOOR_TOLERANCE = 0.03;
export interface FloorWarning {
  who: Role;
  part: Capsule['part'];
  depthMetres: number;
  allowanceMetres: number;
}
const key = (c: Capsule) => `${c.who}:${c.part}`;
const depth = (c: Capsule) => Math.max(0, c.radius - Math.min(c.start[1], c.end[1]));

/** A rounded foot envelope normally reaches slightly below the mat even while the sole is planted. */
export function bindFloorPadding(shapes: readonly Capsule[]): ReadonlyMap<string, number> {
  return new Map(shapes.filter((c) => c.part.endsWith('_foot')).map((c) => [key(c), depth(c)]));
}

/** Global mat is y=0; elevated poses are not floor faults. Do not infer rope/turnbuckle contact. */
export function floorWarnings(shapes: readonly Capsule[], padding: ReadonlyMap<string, number>): FloorWarning[] {
  return shapes.flatMap((c) => {
    const allowanceMetres = FLOOR_TOLERANCE + (padding.get(key(c)) ?? 0);
    const depthMetres = depth(c);
    return depthMetres > allowanceMetres ? [{ who: c.who, part: c.part, depthMetres, allowanceMetres }] : [];
  });
}

export interface FloorSample {
  outcome: Result['id'];
  seconds: number;
  pose: string;
  floor?: FloorWarning[];
}
export interface FloorPeak extends FloorWarning {
  outcome: Result['id'];
  seconds: number;
  pose: string;
}
/** Limit output to one worst excessive envelope per outcome and role. */
export function worstFloorViolations(samples: Iterable<FloorSample>): FloorPeak[] {
  const peaks = new Map<string, FloorPeak>();
  for (const sample of samples)
    for (const row of sample.floor ?? []) {
      const k = `${sample.outcome}:${row.who}`;
      const prior = peaks.get(k);
      if (!prior || row.depthMetres - row.allowanceMetres > prior.depthMetres - prior.allowanceMetres)
        peaks.set(k, { ...row, outcome: sample.outcome, seconds: sample.seconds, pose: sample.pose });
    }
  return [...peaks.values()];
}
