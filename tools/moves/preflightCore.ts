/**
 * Author-time choreography preflight (#1022 and #1008). One deterministic pass that calls the existing checks and
 * only translates their answers into one report shape. It defines no new geometry rule and gates nothing.
 */
import path from 'node:path';
import { readMove } from '../../src/data/moveFile/check';
import type { Move, Result } from '../../src/data/moveFile/move';
import { manFor } from '../../src/data/moveFile/plants';
import type { Role } from '../../src/data/moveFile/sample';
import { filePlayback } from '../../src/scenes/three/fromFile/matchPlayback';
import {
  ARM_JOINTS,
  TORSO_JOINTS,
  checkSolved,
  solvedEnvelope,
  type Joints,
  type Solved,
} from '../../src/systems/guardSkeleton';
import type { Envelope, Triple } from '../../src/systems/guardValidator';
import { frames } from '../poses/guardFrames';
import { loadModel as loadGuardModel } from '../poses/guardModel';
import { groundSample } from './groundSample';
import { checkGround, type GroundLimits, type GroundSample, type Site, type Support } from './groundSupport';
import { joints, readHinge } from './hingeReading';
import {
  defaults as physicalDefaults,
  physicalScan,
  physicalTimes,
  type PhysicalFinding,
  type PhysicalOptions,
} from './physicalCheck';
import { physicalModel, type PhysicalModel } from './physicalModel';
import { report } from './preflightJoin';
import {
  NO_SPEED_LIMIT,
  PLANT_DRIFT_M,
  airborneAt,
  restingLimits,
  restingSample,
  type Airborne,
} from './preflightSupport';
import { penetrationSamples } from './preflightPenetration';
import { CHECKS, type Check, type MoveReport, type Sample } from './preflightTypes';

export interface PreflightModel {
  physical: PhysicalModel;
  /** The approved guard as solved on this model, or why it could not be solved. */
  guard: Solved<Envelope>;
}
export interface PreflightOptions {
  physical: PhysicalOptions;
  /** false skips the (slow) mesh penetration reading. Only an author-time tool that measures it separately sets it. */
  penetration?: boolean;
  ground: GroundLimits;
  /** Spans the author says are in the air on purpose. Reported as exempt, with the reason. */
  airborne?: Airborne[];
}
const ROLES: readonly Role[] = ['attacker', 'defender'];
const GUARD_BONES = [...TORSO_JOINTS, ...ARM_JOINTS.left, ...ARM_JOINTS.right];

/** The physical options with the reach check on, and the ground limits of the existing opt-in support proof.
 * Speed limits are off (a huge finite value, because checkGround rejects Infinity): no human motion budget has been
 * ruled, so the step rule would only flag fast moves. Gap, penetration and drift on declared planted feet stay on. */
export function defaultOptions(): PreflightOptions {
  const { contactTolerance, floorTolerance } = physicalDefaults;
  return {
    physical: { ...physicalDefaults, reach: true },
    ground: {
      gap: contactTolerance,
      penetration: floorTolerance,
      drift: PLANT_DRIFT_M,
      rootSpeed: NO_SPEED_LIMIT,
      jointSpeed: NO_SPEED_LIMIT,
    },
  };
}

const guardCache = new Map<string, Promise<Solved<Envelope>>>();
export function guardEnvelope(id: string): Promise<Solved<Envelope>> {
  let pending = guardCache.get(id);
  if (!pending) {
    pending = loadGuardModel(id).then((model) => {
      const list = frames().filter((f) => f.approved);
      return solvedEnvelope(list.map((f) => model.pose(f.pose)));
    });
    guardCache.set(id, pending);
  }
  return pending;
}
export async function preflightModel(id: string): Promise<PreflightModel> {
  const [physical, guard] = await Promise.all([physicalModel(id), guardEnvelope(id)]);
  return { physical, guard };
}

const CATEGORY: Record<PhysicalFinding['category'], Check> = {
  reach: 'reach',
  floor: 'floor',
  ending: 'ending',
  contact: 'contact',
  overlap: 'collision',
};
function physicalSample(f: PhysicalFinding): Sample {
  const other = f.otherPart ? ` with ${f.otherRole}.${f.otherPart}` : '';
  const base = f.reason ?? (f.status === 'fail' ? 'Beyond its tolerance' : 'Within its tolerance');
  return {
    check: CATEGORY[f.category],
    verdict: f.status,
    outcome: f.outcome,
    role: f.role,
    part: f.part + other,
    frame: f.pose,
    seconds: f.seconds,
    reason: base,
    ...(f.metres === undefined || f.toleranceMetres === undefined
      ? {}
      : { measured: f.metres, limit: f.toleranceMetres, unit: 'metres' as const }),
  };
}

function guardJoints(man: PhysicalModel['skeleton']): Joints {
  return Object.fromEntries(
    GUARD_BONES.map((name) => [name, man.has(name) ? (man.at(name) as unknown as Triple) : undefined])
  );
}

/** Feet whose authored target is on the mat (the existing plant rule), at every key the sample lies between. */
function plantedFeet(
  move: Move,
  result: Result,
  label: string,
  role: Role,
  models: Record<Role, PreflightModel>
): Site[] {
  const [a, d] = [models.attacker.physical.size, models.defender.physical.size];
  const keys = label.split(' → ').map((id) => result.poses.find((p) => p.id === id));
  if (keys.some((k) => !k)) return [];
  return (['left', 'right'] as const)
    .filter((side) =>
      keys.every((key) => {
        const foot = manFor(move, result, key!, role, a, d)[`${side}Foot`];
        return foot.target.kind === 'space' && foot.target.up <= 0 && foot.slides !== 'yes';
      })
    )
    .map((side) => `${side}_foot` as const);
}

function sampleResult(
  move: Move,
  result: Result,
  models: Record<Role, PreflightModel>,
  options: PreflightOptions
): Sample[] {
  const out: Sample[] = [];
  const men = { attacker: models.attacker.physical.skeleton, defender: models.defender.physical.skeleton };
  const player = filePlayback(men, move, result);
  const last = result.poses.at(-1)?.seconds;
  const runs: Record<Role, { sample: GroundSample; frame: string }[][]> = { attacker: [], defender: [] };
  for (const point of physicalTimes(result, options.physical.hz, options.physical.key, options.physical.window)) {
    player.draw(point.seconds * 1000);
    if (options.penetration !== false)
      out.push(...penetrationSamples(move, result, models, { frame: point.pose, seconds: point.seconds }));
    for (const role of ROLES) {
      const at = { outcome: result.id, role, frame: point.pose, seconds: point.seconds };
      for (const joint of joints) {
        const r = readHinge(men[role], joint);
        out.push({
          ...at,
          check: 'hinge',
          part: joint,
          verdict: r.status,
          reason: r.reason,
          ...('current' in r ? { measured: r.current.flexionDegrees, unit: 'degrees' as const } : {}),
        });
      }
      // Only a standing end of an outcome is a recovery endpoint; earlier frames may raise the arms.
      const ends = role === 'attacker' ? result.attackerEnds : result.defenderEnds;
      const endpoint = point.seconds === last && ends === 'standing';
      const guard = checkSolved(guardJoints(men[role]), endpoint ? 'neutral' : 'unknown', models[role].guard);
      if (guard.status === 'fail') {
        const broken = new Set(guard.breaches.map((b) => b.side));
        for (const side of ['left', 'right'] as const)
          if (!broken.has(side))
            out.push({
              ...at,
              check: 'guard',
              part: `${side}_elbow`,
              verdict: 'pass',
              reason: 'Elbow within the approved neutral guard',
            });
        for (const b of guard.breaches)
          out.push({
            ...at,
            check: 'guard',
            part: `${b.side}_elbow`,
            verdict: 'fail',
            reason: `Elbow ${b.axis} outside the approved neutral guard`,
            measured: b.value,
            limit: b.value > b.max ? b.max : b.min,
            unit: b.axis === 'spread' ? 'half shoulder widths' : 'upper-arm lengths',
          });
      } else
        out.push({
          ...at,
          check: 'guard',
          verdict: guard.status === 'pass' ? 'pass' : guard.status === 'allowed' ? 'exempt' : 'unknown',
          reason:
            guard.status === 'unknown'
              ? guard.reasons.join('; ')
              : guard.status === 'allowed'
                ? 'Judged only at a standing recovery endpoint; other frames may raise the arms'
                : 'Elbows within the approved neutral guard',
        });
      const downEnd =
        point.seconds === last && (role === 'attacker' ? result.attackerEnds : result.defenderEnds) === 'down';
      if (downEnd) {
        // A downed ending is judged as resting support below, not as planted feet.
        runs[role].push([]);
        continue;
      }
      const flight = airborneAt(options.airborne, role, point.seconds);
      if (flight) {
        runs[role].push([]);
        out.push({
          ...at,
          check: 'support',
          verdict: 'exempt',
          reason: `Intentional airborne motion: ${flight.reason}`,
        });
        continue;
      }
      const plants = plantedFeet(move, result, point.pose, role, models);
      const open = runs[role].at(-1);
      if (!plants.length) {
        runs[role].push([]);
        out.push({
          ...at,
          check: 'support',
          verdict: 'unknown',
          reason:
            'No support declared: no foot target on the mat here, and hand, knee or body support is not in the schema',
        });
        continue;
      }
      try {
        const support: Support = { phase: 'grounded', plants };
        const sample = groundSample(models[role].physical, role, point.seconds, support);
        (open?.length === 0 || !open ? (runs[role].push([]), runs[role].at(-1)!) : open).push({
          sample,
          frame: point.pose,
        });
      } catch (error) {
        runs[role].push([]);
        out.push({
          ...at,
          check: 'support',
          verdict: 'unknown',
          reason: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }
  for (const role of ROLES)
    if (
      (role === 'attacker' ? result.attackerEnds : result.defenderEnds) === 'down' &&
      (!options.physical.key || options.physical.key === result.poses.at(-1)?.id)
    )
      out.push(...restingSample(models[role].physical, result, role, restingLimits(options.ground)));
  for (const role of ROLES)
    for (const run of runs[role].filter((r) => r.length)) {
      const at = { outcome: result.id, role };
      if (run.length < 2) {
        out.push({
          ...at,
          frame: run[0].frame,
          seconds: run[0].sample.seconds,
          check: 'support',
          verdict: 'unknown',
          reason: 'One sample alone cannot show continuity',
        });
        continue;
      }
      try {
        checkGround(
          run.map((r) => r.sample),
          options.ground
        ).forEach((row, i) => {
          const where = { ...at, frame: run[i].frame, seconds: row.seconds };
          if (!row.failures.length)
            out.push({ ...where, check: 'support', verdict: 'pass', reason: 'Declared support holds' });
          for (const f of row.failures)
            out.push({
              ...where,
              check: 'support',
              verdict: 'fail',
              part: f.site,
              reason: `Support ${f.rule} beyond its limit`,
              measured: f.metres,
              limit: f.limit,
              unit: 'metres',
            });
        });
      } catch (error) {
        out.push({
          ...at,
          frame: run[0].frame,
          seconds: run[0].sample.seconds,
          check: 'support',
          verdict: 'unknown',
          reason: error instanceof Error ? error.message : String(error),
        });
      }
    }
  return out;
}

/** Every raw reading the gate takes of one result in one casting, before like readings are joined: the physical scan
 * (floor, ending, contact, reach, overlap) and the per-sample checks (penetration, hinge, guard, support). */
export function measureResult(
  move: Move,
  result: Result,
  models: Record<Role, PreflightModel>,
  options: PreflightOptions
): Sample[] {
  const physical = { attacker: models.attacker.physical, defender: models.defender.physical };
  const samples = [...physicalScan(move, physical, { ...options.physical, outcome: result.id })].map(physicalSample);
  return [...samples, ...sampleResult(move, result, models, options)];
}

/** Everything the preflight says about one move file's JSON. `file` only names it and checks the id against it. */
export function preflightMove(
  input: { json: unknown; file: string; sha256: string },
  models: Record<Role, PreflightModel>,
  options: PreflightOptions = defaultOptions()
): MoveReport {
  const base = {
    file: input.file,
    sha256: input.sha256,
    models: {
      attacker: { id: models.attacker.physical.id, sha256: models.attacker.physical.sha256 },
      defender: { id: models.defender.physical.id, sha256: models.defender.physical.sha256 },
    },
  };
  const read = readMove(input.json);
  const problems = read.ok
    ? read.move.id + '.json' === path.basename(input.file)
      ? []
      : [`id "${read.move.id}" must match the file name.`]
    : read.problems;
  if (!read.ok || problems.length) {
    const id = read.ok ? read.move.id : path.basename(input.file, '.json');
    const samples: Sample[] = [
      ...problems.map((reason): Sample => ({ check: 'schema', verdict: 'fail', outcome: 'file', reason })),
      ...CHECKS.filter((c) => c !== 'schema').map((check): Sample => ({
        check,
        verdict: 'unknown',
        outcome: 'file',
        reason: 'Not run: the file does not pass the schema',
      })),
    ];
    return report({ move: id, ...base }, samples);
  }
  const move = read.move;
  const samples: Sample[] = [{ check: 'schema', verdict: 'pass', outcome: 'file', reason: 'Passes the move schema' }];
  const physical = { attacker: models.attacker.physical, defender: models.defender.physical };
  for (const f of physicalScan(move, physical, options.physical)) samples.push(physicalSample(f));
  let judged = 0;
  for (const result of move.results) {
    if (options.physical.outcome && options.physical.outcome !== result.id) continue;
    if (result.poses.length) {
      judged++;
      samples.push(...sampleResult(move, result, models, options));
    } else
      for (const check of CHECKS.filter((c) => c !== 'schema'))
        samples.push({
          check,
          verdict: 'unknown',
          outcome: result.id,
          reason: 'The result has no poses, so nothing was measured',
        });
  }
  if (!judged)
    for (const check of CHECKS.filter((c) => c !== 'schema'))
      samples.push({
        check,
        verdict: 'unknown',
        outcome: 'file',
        reason: 'No result with poses was evaluated for this move and outcome',
      });
  return report({ move: move.id, ...base }, samples);
}
