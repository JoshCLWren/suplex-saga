/** Offline, sampled checks. No global readiness gate and no claim of continuous collision safety. */
import { plantReach } from './plantReach';
import type { PlantSolve } from '../../src/scenes/three/fromFile/limbs';
import type { Move, Result } from '../../src/data/moveFile/move';
import type { Role } from '../../src/data/moveFile/sample';
import { clippingWarnings, bindSelfOverlaps, type Part } from '../../src/data/moveFile/clipping';
import { bodyCapsules } from '../../src/scenes/three/fromFile/capsules';
import { filePlayback } from '../../src/scenes/three/fromFile/matchPlayback';
import type { PhysicalModel } from './physicalModel';
import { geometrySample, lowest, regionBones } from './physicalRegions';
import { selectSkinRegion, skinProximity, type ContactMoment } from './skinProximity';
import { firstCrossing } from './physicalCrossing';
import { activeSurfacePairs, bvhFindings } from './physicalBvhFindings';
import type { SurfaceIntersection, TriangleWitness } from './physicalBVH';
import type { Vec } from '../../src/data/moveFile/vec';

export interface PhysicalFinding {
  reach?: ReturnType<typeof plantReach>['reach'];
  category: 'reach' | 'floor' | 'ending' | 'contact' | 'overlap';
  status: 'pass' | 'fail' | 'unknown';
  evidence: 'two-bone' | 'mesh-vertices' | 'sampled-region' | 'capsule-estimate' | 'triangle-crossing' | 'bvh-triangle';
  outcome: Result['id'];
  seconds: number;
  pose: string;
  role: Role;
  part: string;
  otherRole?: Role;
  otherPart?: string;
  metres?: number;
  toleranceMetres?: number;
  reason?: string;
  point?: Vec;
  otherPoint?: Vec;
  regionVertices?: number;
  otherRegionVertices?: number;
  contactId?: string;
  regionTriangles?: number;
  otherRegionTriangles?: number;
  triangleCoverage?: 'missing' | 'disjoint-bounds' | 'budget-exhausted' | 'surface-queried';
  trianglesTested?: number;
  intersectingPairs?: number;
  namedWindowPairs?: number;
  firstTriangle?: TriangleWitness;
  secondTriangle?: TriangleWitness;
  intendedIntersection?: SurfaceIntersection;
  otherIntersection?: SurfaceIntersection;
}
export interface ImpactProbe {
  role: Role;
  part: Part;
  otherRole: Role;
  otherPart: Part;
}
export interface PhysicalOptions {
  hz: number;
  floorTolerance: number;
  contactTolerance: number;
  endingTolerance: number;
  overlapTolerance: number;
  outcome?: Result['id'];
  key?: string;
  failFast?: boolean;
  probes?: readonly ImpactProbe[];
  reach?: boolean;
  crossings?: boolean;
  bvh?: boolean;
  bvhPairBudget?: number;
  /** Only sample times inside [from, to] seconds: for a local re-measurement by an author-time tool. */
  window?: readonly [number, number];
}
export const defaults: PhysicalOptions = {
  hz: 15,
  floorTolerance: 0.03,
  contactTolerance: 0.07,
  endingTolerance: 0.12,
  overlapTolerance: 0.04,
};
const roles: readonly Role[] = ['attacker', 'defender'];
export function* physicalTimes(result: Result, hz: number, key?: string, window?: readonly [number, number]) {
  if (!Number.isFinite(hz) || hz <= 0 || hz > 120) throw Error('hz must be between 0 and 120');
  if (key && !result.poses.some((p) => p.id === key)) return;
  for (let i = 0; i < result.poses.length; i++) {
    const pose = result.poses[i],
      next = result.poses[i + 1];
    if (key && pose.id !== key) continue;
    const steps = key || !next ? 1 : Math.max(1, Math.ceil((next.seconds - pose.seconds) * hz));
    for (let j = 0; j < steps; j++) {
      const seconds = pose.seconds + (next ? ((next.seconds - pose.seconds) * j) / steps : 0);
      if (window && (seconds < window[0] - 1e-9 || seconds > window[1] + 1e-9)) continue;
      yield { seconds, pose: j ? `${pose.id} → ${next?.id}` : pose.id };
    }
  }
}
function contactsAt(result: Result, time: number) {
  return result.contacts.filter((c) => {
    const from = result.poses.find((p) => p.id === c.fromPose),
      to = result.poses.find((p) => p.id === c.toPose);
    return from && to && time >= from.seconds - 1e-8 && time <= to.seconds + 1e-8;
  });
}
export function floorFinding(
  moment: ContactMoment,
  role: Role,
  point: Vec | undefined,
  missing: number,
  tolerance: number
): PhysicalFinding {
  const base = { outcome: moment.outcome, pose: moment.pose, seconds: moment.seconds, role, part: 'visible_mesh' };
  if (!point)
    return {
      ...base,
      category: 'floor',
      status: 'unknown',
      evidence: 'mesh-vertices',
      reason: 'No finite visible geometry',
    };
  const depth = Math.max(0, -point[1]);
  return {
    ...base,
    category: 'floor',
    status: depth > tolerance ? 'fail' : missing ? 'unknown' : 'pass',
    evidence: 'mesh-vertices',
    metres: depth,
    toleranceMetres: tolerance,
    point,
    ...(missing ? { reason: 'Incomplete mesh coverage' } : {}),
  };
}
export function* physicalScan(
  move: Move,
  models: Record<Role, PhysicalModel>,
  options: PhysicalOptions = defaults
): Generator<PhysicalFinding> {
  for (const limit of [
    options.floorTolerance,
    options.contactTolerance,
    options.endingTolerance,
    options.overlapTolerance,
  ])
    if (!Number.isFinite(limit) || limit < 0) throw Error('Tolerances must be finite nonnegative metres');
  if (
    options.bvhPairBudget !== undefined &&
    (!Number.isSafeInteger(options.bvhPairBudget) || options.bvhPairBudget < 1)
  )
    throw Error('Invalid triangle-pair budget');
  const men = { attacker: models.attacker.skeleton, defender: models.defender.skeleton };
  const shapes = () => roles.flatMap((role) => bodyCapsules(role, men[role], models[role].profile.radii));
  men.attacker.reset();
  men.defender.reset();
  const baseline = bindSelfOverlaps(shapes());
  for (const result of move.results) {
    if (options.outcome && options.outcome !== result.id) continue;
    if (!result.poses.length) continue;
    const plants: PlantSolve[] = [];
    const player = filePlayback(
      men,
      move,
      result,
      undefined,
      options.reach ? (solve) => plants.push(solve) : undefined
    );
    for (const point of physicalTimes(result, options.hz, options.key, options.window)) {
      plants.length = 0;
      player.draw(point.seconds * 1000);
      const moment = { move: move.id, outcome: result.id, ...point };
      for (const solve of plants) {
        const reading = plantReach(solve, options.contactTolerance);
        yield { ...moment, role: solve.role, part: solve.limb, category: 'reach', evidence: 'two-bone', ...reading };
        if (options.failFast && reading.status === 'fail') return;
      }
      const contacts = contactsAt(result, point.seconds);
      const impact = result.impact?.pose === point.pose;
      const probes = impact ? (options.probes ?? []) : [];
      const final = point.seconds === result.poses.at(-1)?.seconds;
      const geom = {
        attacker: geometrySample(
          models.attacker.meshes,
          Boolean(contacts.length || final || probes.length || options.bvh),
          Boolean(options.crossings || options.bvh)
        ),
        defender: geometrySample(
          models.defender.meshes,
          Boolean(contacts.length || final || probes.length || options.bvh),
          Boolean(options.crossings || options.bvh)
        ),
      };
      for (const role of roles) {
        const floor = floorFinding(
          moment,
          role,
          lowest(geom[role].points),
          geom[role].missingMeshes,
          options.floorTolerance
        );
        yield floor;
        if (options.failFast && floor.status === 'fail') return;
        if (!final) continue;
        const ending = role === 'attacker' ? result.attackerEnds : result.defenderEnds;
        if (ending === 'on_top_rope') {
          yield {
            ...point,
            outcome: result.id,
            category: 'ending',
            status: 'unknown',
            evidence: 'sampled-region',
            role,
            part: ending,
            reason: 'Ring geometry not evaluated',
          };
          continue;
        }
        const bones =
          ending === 'down'
            ? ['pelvis', 'spine_01', 'spine_02', 'spine_03']
            : [...regionBones.left_foot, ...regionBones.right_foot];
        const region = selectSkinRegion({ role, model: models[role].id, part: ending, bones }, geom[role].skin);
        const low = lowest(region.points),
          gap = low ? Math.max(0, low[1]) : undefined;
        const status =
          gap === undefined || region.points.length < 8 || geom[role].missingMeshes
            ? 'unknown'
            : gap > options.endingTolerance
              ? 'fail'
              : 'pass';
        yield {
          ...point,
          outcome: result.id,
          category: 'ending',
          status,
          evidence: 'sampled-region',
          role,
          part: ending,
          metres: gap,
          toleranceMetres: options.endingTolerance,
          point: low,
          regionVertices: region.points.length,
          reason: 'Ending support region above mat; not a balance proof',
        };
        if (options.failFast && status === 'fail') return;
      }
      const region = (role: Role, part: Part) =>
        selectSkinRegion({ role, model: models[role].id, part, bones: regionBones[part] }, geom[role].skin);
      if (impact && !contacts.length && !probes.length)
        yield {
          ...point,
          outcome: result.id,
          category: 'contact',
          status: 'unknown',
          evidence: 'sampled-region',
          role: 'attacker',
          part: 'impact',
          reason: 'No named contact or explicit impact probe',
        };
      for (const probe of probes) {
        const distance = skinProximity(
          moment,
          region(probe.role, probe.part),
          region(probe.otherRole, probe.otherPart)
        );
        const status =
          distance.kind === 'unknown' || geom[probe.role].missingMeshes || geom[probe.otherRole].missingMeshes
            ? 'unknown'
            : distance.distanceMetres > options.contactTolerance
              ? 'fail'
              : 'pass';
        yield {
          ...point,
          ...probe,
          outcome: result.id,
          category: 'contact',
          status,
          evidence: 'sampled-region',
          metres: distance.kind === 'sampled' ? distance.distanceMetres : undefined,
          point: distance.kind === 'sampled' ? distance.firstPoint : undefined,
          otherPoint: distance.kind === 'sampled' ? distance.secondPoint : undefined,
          regionVertices: distance.first.distinctVertices,
          otherRegionVertices: distance.second.distinctVertices,
          toleranceMetres: options.contactTolerance,
          reason: 'Explicit impact probe; unsigned sampled separation',
        };
        if (options.failFast && status === 'fail') return;
      }
      for (const contact of contacts) {
        const base: Pick<
          PhysicalFinding,
          'outcome' | 'seconds' | 'pose' | 'category' | 'role' | 'part' | 'contactId' | 'toleranceMetres'
        > = {
          ...point,
          outcome: result.id,
          category: 'contact',
          role: contact.who,
          part: contact.part,
          contactId: contact.id,
          toleranceMetres: options.contactTolerance,
        };
        const first = region(contact.who, contact.part);
        if (contact.against.kind === 'ring') {
          yield { ...base, status: 'unknown', evidence: 'sampled-region', reason: 'Ring mesh not evaluated' };
          continue;
        }
        if (contact.against.kind === 'mat') {
          const low = lowest(first.points);
          const gap = low ? Math.abs(low[1]) : undefined;
          const status =
            gap === undefined || first.points.length < 8 || geom[contact.who].missingMeshes
              ? 'unknown'
              : gap > options.contactTolerance
                ? 'fail'
                : 'pass';
          yield { ...base, status, evidence: 'sampled-region', otherPart: 'mat', metres: gap, point: low };
          if (options.failFast && status === 'fail') return;
          continue;
        }
        const other = contact.against;
        const distance = skinProximity(moment, first, region(other.who, other.part));
        const status =
          distance.kind === 'unknown' || geom[contact.who].missingMeshes || geom[other.who].missingMeshes
            ? 'unknown'
            : distance.distanceMetres > options.contactTolerance
              ? 'fail'
              : 'pass';
        yield {
          ...base,
          status,
          evidence: 'sampled-region',
          otherRole: other.who,
          otherPart: other.part,
          metres: distance.kind === 'sampled' ? distance.distanceMetres : undefined,
          point: distance.kind === 'sampled' ? distance.firstPoint : undefined,
          otherPoint: distance.kind === 'sampled' ? distance.secondPoint : undefined,
          regionVertices: distance.first.distinctVertices,
          otherRegionVertices: distance.second.distinctVertices,
          reason: 'Unsigned nearest selected skin vertices, not signed collision',
        };
        if (options.failFast && status === 'fail') return;
      }
      if (options.bvh) {
        for (const finding of bvhFindings(
          moment,
          geom,
          activeSurfacePairs(contacts, probes),
          options.contactTolerance,
          options.bvhPairBudget ?? 25000
        )) {
          yield finding;
          if (options.failFast && finding.status === 'fail') return;
        }
      }
      if (options.crossings) {
        const crossing = firstCrossing(geom.attacker.triangles, geom.defender.triangles);
        yield {
          ...point,
          outcome: result.id,
          category: 'overlap',
          status: 'unknown',
          evidence: 'triangle-crossing',
          role: 'attacker',
          part: crossing?.firstMesh ?? 'visible_mesh',
          otherRole: 'defender',
          otherPart: crossing?.secondMesh ?? 'visible_mesh',
          point: crossing?.point,
          reason: crossing
            ? 'Proper inter-mesh edge/triangle crossing observed; intent and penetration depth unknown'
            : 'No proper crossing found; coplanar, containment and between-sample collision unproven',
        };
      }
      for (const warning of clippingWarnings(point.pose, shapes(), options.overlapTolerance, baseline)) {
        const a = warning.inside,
          b = warning.other;
        const intentional = contacts.some(
          (c) =>
            c.against.kind === 'body' &&
            ((c.who === a.who && c.part === a.part && c.against.who === b.who && c.against.part === b.part) ||
              (c.who === b.who && c.part === b.part && c.against.who === a.who && c.against.part === a.part))
        );
        yield {
          ...point,
          outcome: result.id,
          category: 'overlap',
          status: 'unknown',
          evidence: 'capsule-estimate',
          role: a.who,
          part: a.part,
          otherRole: b.who,
          otherPart: b.part,
          metres: warning.depthMetres,
          toleranceMetres: options.overlapTolerance,
          reason: intentional
            ? 'Declared contact, depth advisory only'
            : 'Potential unintended overlap, not mesh collision proof',
        };
      }
    }
  }
}
