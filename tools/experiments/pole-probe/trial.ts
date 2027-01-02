import { groundSample } from '../../moves/groundSample';
import { checkGround, type GroundSample } from '../../moves/groundSupport';
import type { Man } from '../../../src/data/moveFile/body';
import type { Role } from '../../../src/data/moveFile/sample';
import {
  add,
  cross,
  dot,
  inverse,
  length,
  scale,
  sub,
  turn,
  unit,
  REACH_EPSILON,
  type Vec,
} from '../../../src/data/moveFile/vec';
import { poseMen } from '../../../src/scenes/three/fromFile/pose';
import { sizeOf } from '../../../src/scenes/three/fromFile/parts';
import type { PlantSolve } from '../../../src/scenes/three/fromFile/limbs';
import { manBetween } from '../../moves/editorMix';
import { readHinge } from '../../moves/hingeReading';
import { plantReach } from '../../moves/plantReach';
import { displacement } from '../../moves/segments/transitionFrame';
import { defaults } from '../../moves/physicalCheck';
import type { PhysicalModel } from '../../moves/physicalModel';
import { POLE_CUTOFF, polePath, transverse } from './path';

type Pair = Record<Role, PhysicalModel>;
type Side = 'left' | 'right';
export type Case = 'ordinary' | 'opposed' | 'parallel' | 'near-straight';
const direction = ([forward, up, right]: Vec) => ({ forward, up, right });

// One second of steady interpolation. Twice the physical cadence includes the exact midpoint.
const steps = 2 * defaults.hz;
export function trial(
  models: Pair,
  base: Record<Role, Man>,
  role: Role,
  side: Side,
  arm: boolean,
  kind: Case,
  surfaces = false
) {
  const men = { attacker: models.attacker.skeleton, defender: models.defender.skeleton };
  const man = men[role];
  const hand = `${side}Hand` as const,
    foot = `${side}Foot` as const;
  const limb = arm ? hand : foot;
  const joint = arm ? (`${side}_elbow` as const) : (`${side}_knee` as const);
  const actor = structuredClone(base.attacker);
  const sign = side === 'left' ? -1 : 1;
  actor.chest = { bend: 0, side: 0, twist: 0 };
  actor.hips.up = arm ? 0.35 : 0.75;
  actor.pitch = arm ? 90 : 0;
  actor[hand].palm = null;
  actor[limb].target = {
    kind: 'space',
    from: 'start',
    forward: actor.hips.forward + (arm ? 0.5 : 0.1),
    right: sign * (arm ? 0.2 : 0.12),
    up: 0,
  };
  const draw = (from: Man, to: Man, share: number) => {
    const hits: PlantSolve[] = [];
    poseMen(
      men,
      { from: { ...base, [role]: from }, to: { ...base, [role]: to }, share },
      'grapple',
      undefined,
      undefined,
      true,
      (solve) => {
        if (solve.role === role && solve.limb === limb) hits.push(solve);
      }
    );
    if (hits.length !== 1) throw Error('Expected one final plant solve');
    return hits[0];
  };
  let seed = draw(actor, actor, 0);
  if (kind === 'near-straight') {
    const [x, y, z] = sub(seed.root, seed.requested);
    const distance = seed.upper + seed.lower - 2 * REACH_EPSILON;
    actor.hips.up += (Math.sqrt(distance ** 2 - x * x - z * z) - y) / sizeOf(man);
    seed = draw(actor, actor, 0);
  }
  const body = man.turned(arm ? 'spine_03' : 'pelvis');
  const chord = turn(inverse(body), sub(seed.requested, seed.root));
  const axis = unit(chord);
  const start = unit(transverse([arm ? -1 : 1, 0, 0], axis));
  const tangent = cross(axis, start);
  const a = kind === 'parallel' ? add(axis, start) : start;
  const b =
    kind === 'ordinary'
      ? add(start, scale(tangent, sign))
      : kind === 'parallel'
        ? add(sub(axis, start), scale(tangent, POLE_CUTOFF))
        : scale(start, -1);
  const withPole = (v: Vec) => {
    const pose = structuredClone(actor);
    if (arm) pose[hand].elbow = direction(v);
    else pose[foot].knee = direction(v);
    return pose;
  };
  const from = withPole(a),
    to = withPole(b);
  const editor = manBetween(from, to, 0.5, {
    corner: 0,
    spread: (sizeOf(men.attacker) + sizeOf(men.defender)) / 2,
    height: sizeOf(man),
  });
  const editorPole = arm ? editor[hand].elbow : editor[foot].knee;
  if (!editorPole) throw Error('No editor pole');
  const midpoint: Vec = [editorPole.forward, editorPole.up, editorPole.right];
  draw(editor, editor, 0);
  const inserted = readHinge(man, joint);
  if (!('pivot' in inserted)) throw Error('Missing editor pivot');
  const path = polePath(chord, a, b, sign);
  if (path.kind === 'unknown') throw Error(path.reason);
  const snapshots: GroundSample[][] = [[], []];
  const site = arm ? (`${side}_hand` as const) : (`${side}_foot` as const);
  const sample = (share: number, candidate: boolean) => {
    const p = candidate ? withPole(path.sample(share)) : undefined;
    const solve = draw(p ?? from, p ?? to, share);
    if (surfaces && kind === 'opposed' && Math.abs(Math.round(share * steps) - steps / 2) <= 1) {
      snapshots[Number(candidate)].push(groundSample(models[role], role, share, { phase: 'grounded', plants: [site] }));
    }
    const reading = plantReach(solve, defaults.contactTolerance);
    const hinge = readHinge(man, joint);
    if (!('pivot' in hinge) || reading.metres === undefined) throw Error('Unavailable geometry');
    const offset = transverse(sub(hinge.pivot, solve.root), unit(sub(solve.requested, solve.root)));
    return {
      share,
      pivot: hinge.pivot,
      offset,
      endpoint: solve.solved,
      reach: reading.metres,
      reachStatus: reading.status,
      hinge: hinge.status,
      flexion: hinge.current.flexionDegrees,
      targetMotion: displacement(seed.requested, solve.requested),
    };
  };
  const series = (candidate: boolean) => Array.from({ length: steps + 1 }, (_, i) => sample(i / steps, candidate));
  const before = series(false),
    after = series(true);
  function surfaceEvidence(samples: GroundSample[]) {
    if (!samples.length) return;
    // In this stationary one-second trial a half circle at the upper segment radius
    // bounds uniform arc travel. This budget is not an anatomical speed limit.
    const budget = Math.PI * seed.upper;
    const checked = checkGround(samples, {
      gap: defaults.contactTolerance,
      penetration: defaults.floorTolerance,
      drift: defaults.contactTolerance,
      rootSpeed: REACH_EPSILON,
      jointSpeed: budget,
    });
    return {
      site,
      upperArcBudget: budget,
      gaps: samples.map((s) => s.gaps[site]),
      failures: checked.map((r) => ({ seconds: r.seconds, issues: r.failures })),
    };
  }
  const summarize = (rows: typeof before, samples: GroundSample[]) => {
    const changes = rows.slice(1).map((r, i) => {
      const last = rows[i];
      const degrees = (Math.atan2(length(cross(last.offset, r.offset)), dot(last.offset, r.offset)) * 180) / Math.PI;
      return { from: last.share, to: r.share, metres: displacement(r.pivot, last.pivot), degrees };
    });
    return {
      surface: surfaceEvidence(samples),
      peak: changes.reduce((a, b) => (a.metres >= b.metres ? a : b)),
      maxDegrees: Math.max(...changes.map((c) => c.degrees)),
      maxReachError: Math.max(...rows.map((r) => r.reach)),
      maxTargetMotion: Math.max(...rows.map((r) => r.targetMotion)),
      reachWarnings: rows.filter((r) => r.reachStatus !== 'pass').length,
      hingeFailures: rows.filter((r) => r.hinge === 'fail').length,
      first: rows[0],
      middle: rows[steps / 2],
      last: rows[steps],
    };
  };
  return {
    model: models[role].id,
    role,
    limb,
    kind,
    hz: steps,
    mode: path.kind,
    winding: sign,
    minimum: path.minimum,
    editorLength: length(midpoint),
    editorProjected: length(transverse(midpoint, axis)),
    editorPivotDelta: displacement(inserted.pivot, before[steps / 2].pivot),
    before: summarize(before, snapshots[0]),
    after: summarize(after, snapshots[1]),
    maxEndpointDelta: Math.max(...after.map((r, i) => displacement(r.endpoint, before[i].endpoint))),
    maxPivotDelta: Math.max(...after.map((r, i) => displacement(r.pivot, before[i].pivot))),
  };
}
