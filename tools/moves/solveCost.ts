/**
 * What the pose solver minimises: the gate's own readings. Every number here comes from `measureResult`, the same
 * samples `pnpm move:gate` judges; this file only adds them up. Nothing is measured a second way.
 */
import { readMove } from '../../src/data/moveFile/check';
import type { Move, Result } from '../../src/data/moveFile/move';
import type { Role } from '../../src/data/moveFile/sample';
import { BLOCKING } from './gateRules';
import { measureResult, type PreflightModel, type PreflightOptions } from './preflightCore';
import type { Check, Sample } from './preflightTypes';

type Json = any;
export interface Casting {
  /** The model ids, for reports. */
  ids: Record<Role, string>;
  models: Record<Role, PreflightModel>;
}
export interface Scene {
  castings: Casting[];
  options: PreflightOptions;
}
export interface Reading {
  casting: number;
  sample: Sample;
}
export interface Evaluation {
  readings: Reading[];
  /** Sum of every blocking failure's excess over its limit, in metres: what the solver drives to zero. */
  cost: number;
  /** Failures by check: how many readings and the largest excess (metres). */
  by: Partial<Record<Check, { fails: number; worst: number; measured: number }>>;
  /** Advisory limits the solver must not make worse. */
  hingeFails: number;
  guardExcess: number;
  unknownPenetration: number;
}

/** A failing reading with no number to subtract (it has no excess) still counts, as a small fixed cost. */
export const UNMEASURED_COST = 0.05;
const COSTED: readonly Check[] = BLOCKING.filter((c) => c !== 'schema');

export function summarise(readings: readonly Reading[]): Evaluation {
  const e: Evaluation = {
    readings: [...readings],
    cost: 0,
    by: {},
    hingeFails: 0,
    guardExcess: 0,
    unknownPenetration: 0,
  };
  for (const { sample: s } of readings) {
    if (s.check === 'penetration' && s.verdict === 'unknown') e.unknownPenetration++;
    if (s.verdict !== 'fail') continue;
    const excess = s.measured !== undefined && s.limit !== undefined ? Math.max(0, s.measured - s.limit) : undefined;
    if (s.check === 'hinge') e.hingeFails++;
    if (s.check === 'guard') e.guardExcess += excess ?? 0.1;
    if (!COSTED.includes(s.check)) continue;
    e.cost += excess ?? UNMEASURED_COST;
    const row = (e.by[s.check] ??= { fails: 0, worst: 0, measured: 0 });
    row.fails++;
    row.worst = Math.max(row.worst, excess ?? 0);
    row.measured = Math.max(row.measured, s.measured ?? 0);
  }
  return e;
}

/** Measure one result of a move file in every casting. `window` limits the times; `penetration: false` skips the
 * slow mesh reading. Undefined when the file no longer passes the schema. */
export function evaluate(
  json: Json,
  resultId: string,
  scene: Scene,
  opts: { window?: readonly [number, number]; penetration?: boolean; castings?: readonly number[] } = {}
): Evaluation | undefined {
  const read = readMove(json);
  if (!read.ok) return undefined;
  const move: Move = read.move;
  const result: Result | undefined = move.results.find((r) => r.id === resultId);
  if (!result) return undefined;
  const readings: Reading[] = [];
  scene.castings.forEach((c, casting) => {
    if (opts.castings && !opts.castings.includes(casting)) return;
    const options: PreflightOptions = {
      ...scene.options,
      penetration: opts.penetration !== false,
      physical: { ...scene.options.physical, ...(opts.window ? { window: opts.window } : {}) },
    };
    for (const sample of measureResult(move, result, c.models, options)) readings.push({ casting, sample });
  });
  return summarise(readings);
}

/** A candidate is better when its cost fell and it made no advisory limit worse (hinge, guard) or lost penetration
 * evidence. `EPS` is a micrometre: a strictly smaller number. */
export const EPS = 1e-6;
export function better(candidate: Evaluation | undefined, base: Evaluation): candidate is Evaluation {
  return (
    candidate !== undefined &&
    candidate.cost < base.cost - EPS &&
    candidate.hingeFails <= base.hingeFails &&
    candidate.guardExcess <= base.guardExcess + EPS &&
    candidate.unknownPenetration <= base.unknownPenetration
  );
}
