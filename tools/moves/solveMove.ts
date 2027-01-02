/**
 * Author-time pose correction (`pnpm move:solve`). It edits a copy of a move file's keys, using the gate's own readings
 * (floor, resting support, plant drift, inter-body penetration, contact, reach) as the cost, and keeps an edit only
 * when that cost falls and no advisory limit (hinge, guard) gets worse. It never changes a tolerance or any runtime
 * code: the corrected keys are written to a new file, and the gate judges that file as it judges any other.
 *
 * Stage 1: root height and foot locking, for floor, float and drift, with the correction spilled smoothly onto the
 * neighbouring keys. Stage 2: penetration separation along the crossing direction, by limb target or root offset.
 */
import { readMove } from '../../src/data/moveFile/check';
import type { Result } from '../../src/data/moveFile/move';
import type { Role } from '../../src/data/moveFile/sample';
import { filePlayback } from '../../src/scenes/three/fromFile/matchPlayback';
import { measuredSize } from '../../src/scenes/three/fromFile/modelFit';
import { boneRegion, type Region } from './penetration';
import { geometrySample } from './physicalRegions';
import { better, evaluate, summarise, type Evaluation, type Reading, type Scene } from './solveCost';
import {
  AXES,
  applyEdits,
  editable,
  magnitude,
  merge,
  read,
  scale,
  spill,
  type Axis,
  type Edit,
  type Part,
  type Sizes,
  type Var,
} from './solveVars';

type Json = any;

/** Aim to clear a limit with this share of it to spare, so a tolerance is met and not merely touched. */
export const CLEAR_FRACTION = 0.5;
/** A resting body is aimed at a gap of this share of its float limit: on the mat, with no sink. */
export const REST_FRACTION = 0.25;
/** The most one pass may move a variable, and the most the solver may move it in all, in metres. */
export const MAX_STEP_M = 0.25;
export const MAX_TOTAL_M = 0.5;
/** Probe step for a violation no formula explains (a reach clamp, a plant gap), in metres. */
export const PROBE_STEP_M = 0.02;
/** Spare room added to a penetration separation, in metres. */
export const SEPARATION_MARGIN_M = 0.005;
export const STAGE1_PASSES = 8;
export const STAGE2_EDITS = 60;
/** An edit must remove at least this share of the violation's excess from the window's cost, or it is not worth a key. */
export const MIN_GAIN = 0.25;
/** Share of an edit that spills onto the neighbouring keys. */
export const SPILL_FRACTION = 0.5;

export interface Applied {
  stage: 1 | 2;
  result: string;
  what: string;
  edits: { role: Role; pose: string; part: Part; axis: Axis; delta: number }[];
  costBefore: number;
  costAfter: number;
}
export interface Solved {
  json: Json;
  applied: Applied[];
  /** Readings still failing after the solver stopped: what it could not clear. */
  stuck: string[];
  /** Total shift per variable, in metres, over the whole file. */
  shifts: { role: Role; pose: string; part: Part; axis: Axis; total: number }[];
}

const limbOf = (r: Region | 'unskinned'): Part => {
  const side = r.startsWith('left_') ? 'left' : r.startsWith('right_') ? 'right' : undefined;
  if (!side) return 'root';
  if (/_(foot|shin|thigh)$/.test(r)) return `${side}Foot`;
  if (/_(hand|forearm|upper_arm)$/.test(r)) return `${side}Hand`;
  return 'root';
};

export function sizesOf(scene: Scene): Sizes {
  const c = scene.castings[0];
  return {
    attacker: measuredSize(c.models.attacker.physical.skeleton),
    defender: measuredSize(c.models.defender.physical.skeleton),
  };
}

/** The poses that bracket a time: the key itself when the time is on one, else the key before and the key after. */
export function bracket(result: Result, t: number): number[] {
  const at = result.poses.findIndex((p) => Math.abs(p.seconds - t) < 1e-6);
  if (at >= 0) return [at];
  const after = result.poses.findIndex((p) => p.seconds > t);
  return after <= 0 ? [Math.max(0, result.poses.length - 1)] : [after - 1, after];
}
/** Times an edit to these keys can change: from the key before the first to the key after the last. */
function windowOf(result: Result, keys: number[]): [number, number] {
  // Two keys either side: an edit spills onto its neighbours, and each neighbour changes the interval beyond it.
  const lo = Math.max(0, Math.min(...keys) - 2),
    hi = Math.min(result.poses.length - 1, Math.max(...keys) + 2);
  return [result.poses[lo].seconds, result.poses[hi].seconds];
}

/** Which hand, foot or the root owns the lowest skin vertex of a man at a time: where a floor breach comes from. */
function lowestOwner(scene: Scene, casting: number, json: Json, result: Result, role: Role, t: number): Part {
  const read_ = readMove(json);
  if (!read_.ok) return 'root';
  const c = scene.castings[casting];
  const player = filePlayback(
    { attacker: c.models.attacker.physical.skeleton, defender: c.models.defender.physical.skeleton },
    read_.move,
    result
  );
  player.draw(t * 1000);
  const g = geometrySample(c.models[role].physical.meshes, true, false);
  let at = -1,
    low = Infinity;
  g.points.forEach((p, i) => {
    if (p[1] < low) ((low = p[1]), (at = i));
  });
  const top = g.skin[at]?.influences.reduce((a, b) => (b.weight > a.weight ? b : a));
  const region = top ? boneRegion(top.bone) : 'other';
  // A sunk shin or forearm is lifted by the foot or hand that carries it.
  return /_(foot|shin|thigh|hand|forearm|upper_arm)$/.test(region) ? limbOf(region) : 'root';
}

const fmt = (e: Edit, result: Result) =>
  `${e.v.role}.${result.poses[e.v.pose].id}.${e.v.part}.${e.v.axis} ${e.delta >= 0 ? '+' : ''}${(e.delta * 100).toFixed(1)} cm`;
const record = (e: Edit, result: Result): Applied['edits'][number] => ({
  role: e.v.role,
  pose: result.poses[e.v.pose].id,
  part: e.v.part,
  axis: e.v.axis,
  delta: Math.round(e.delta * 10000) / 10000,
});

/** Stage 1 proposals from the failing readings of an evaluation: what the floor, resting and plant readings ask for. */
function stageOneEdits(scene: Scene, json: Json, result: Result, ev: Evaluation, sizes: Sizes, carry = false): Edit[] {
  const edits: Edit[] = [];
  const var_ = (role: Role, pose: number, part: Part, axis: Axis): Var => ({ role, pose, part, axis });
  const last = result.poses.length - 1;
  for (const { casting, sample: s } of ev.readings) {
    if (s.verdict !== 'fail' || !s.role || s.seconds === undefined || s.measured === undefined || s.limit === undefined)
      continue;
    const keys = bracket(result, s.seconds);
    if (s.check === 'floor') {
      const part = lowestOwner(scene, casting, json, result, s.role, s.seconds);
      const lift = s.measured - s.limit * CLEAR_FRACTION;
      for (const k of keys) {
        const v = var_(s.role, k, part, 'up');
        edits.push({ v: editable(json, result.id, v, sizes) ? v : var_(s.role, k, 'root', 'up'), delta: lift });
      }
    } else if (s.check === 'support' && /floats/.test(s.reason))
      edits.push({ v: var_(s.role, last, 'root', 'up'), delta: -(s.measured - s.limit * REST_FRACTION) });
    else if (s.check === 'support' && /sinks/.test(s.reason))
      edits.push({ v: var_(s.role, last, 'root', 'up'), delta: s.measured - s.limit * CLEAR_FRACTION });
    else if (s.check === 'support' && /(left|right)_foot/.test(s.part ?? '')) {
      const limb = (s.part!.startsWith('left') ? 'leftFoot' : 'rightFoot') as Part;
      if (/penetration/.test(s.reason))
        for (const k of keys)
          edits.push({ v: var_(s.role, k, limb, 'up'), delta: s.measured - s.limit * CLEAR_FRACTION });
      else if (/drift/.test(s.reason) && keys.length === 2)
        // Foot locking: the later key's foot stands where the earlier one does.
        for (const axis of ['forward', 'right'] as const) {
          const a = read(json, result.id, var_(s.role, keys[0], limb, axis), sizes),
            b = read(json, result.id, var_(s.role, keys[1], limb, axis), sizes);
          if (a !== undefined && b !== undefined && a !== b)
            edits.push({ v: var_(s.role, keys[1], limb, axis), delta: a - b });
        }
    }
  }
  const clipped = merge(edits).map((e) => ({ v: e.v, delta: Math.max(-MAX_STEP_M, Math.min(MAX_STEP_M, e.delta)) }));
  // The correction of a root height is spilled onto the neighbouring keys, so it rises and falls.
  const roots = clipped.filter((e) => e.v.part === 'root' && e.v.axis === 'up');
  const lifted = spill(roots, result.poses.length, SPILL_FRACTION);
  // Foot locking: with `carry`, each hand and foot the man keeps in a fixed place rises with his hips, so a lifted
  // body is not stretched off its own limbs (a lying man sunk in the mat moves up whole).
  const carried: Edit[] = [];
  if (carry)
    for (const e of [...roots, ...lifted])
      for (const part of ['leftHand', 'rightHand', 'leftFoot', 'rightFoot'] as const) {
        const v: Var = { ...e.v, part };
        if (editable(json, result.id, v, sizes)) carried.push({ v, delta: e.delta });
      }
  return merge([...clipped, ...lifted, ...carried]);
}

/** Try each probe on the root height and keep the best. For violations no formula explains (reach clamps, plant gaps). */
function probeRoot(
  scene: Scene,
  json: Json,
  result: Result,
  sizes: Sizes,
  base: Evaluation,
  role: Role,
  keys: number[],
  log: (s: string) => void
): { json: Json; ev: Evaluation; edits: Edit[] } | undefined {
  let best: { json: Json; ev: Evaluation; edits: Edit[] } | undefined;
  for (const step of [PROBE_STEP_M, -PROBE_STEP_M, 2 * PROBE_STEP_M, -2 * PROBE_STEP_M]) {
    const edits = keys.map((k): Edit => ({ v: { role, pose: k, part: 'root', axis: 'up' }, delta: step }));
    const copy = applyEdits(json, result.id, edits, sizes);
    const ev = copy && evaluate(copy, result.id, scene, { penetration: false });
    if (copy && ev && better(ev, base) && (!best || ev.cost < best.ev.cost)) best = { json: copy, ev, edits };
  }
  if (best) log(`  probe ${role} root up at ${keys.map((k) => result.poses[k].id).join('/')}`);
  return best;
}

/** The most any one number may have moved from the file as given, in metres (MAX_TOTAL_M). */
export function withinTotal(origin: Json, json: Json, resultId: string, edits: readonly Edit[], sizes: Sizes): boolean {
  return edits.every((e) => {
    const a = read(origin, resultId, e.v, sizes),
      b = read(json, resultId, e.v, sizes);
    return a === undefined || b === undefined || Math.abs(b + e.delta - a) <= MAX_TOTAL_M;
  });
}

/** Why a proposal was turned down: the cost parts and advisory counts it would have produced. */
function describeWhy(
  scene: Scene,
  json: Json,
  resultId: string,
  proposal: Edit[],
  base: Evaluation,
  sizes: Sizes
): string {
  const copy = applyEdits(json, resultId, proposal, sizes);
  if (!copy) return 'an edit landed on a field that is not editable';
  const ev = evaluate(copy, resultId, scene, { penetration: false });
  if (!ev) return 'the edited file no longer passes the schema';
  const by = (e: Evaluation) =>
    Object.entries(e.by)
      .map(([k, v]) => `${k}:${v.fails}/${(v.measured * 100).toFixed(0)}cm`)
      .join(' ');
  return `proposal gives cost ${ev.cost.toFixed(4)} [${by(ev)}] hinge ${ev.hingeFails} (was ${base.hingeFails}) guard ${ev.guardExcess.toFixed(3)} (was ${base.guardExcess.toFixed(3)}); was [${by(base)}]`;
}

export function stageOne(
  scene: Scene,
  start: Json,
  resultId: string,
  log: (s: string) => void,
  applied: Applied[]
): Json {
  const sizes = sizesOf(scene);
  let json = start;
  const origin = start;
  const result = () => {
    const r = readMove(json);
    return r.ok ? r.move.results.find((x) => x.id === resultId)! : undefined;
  };
  let base = evaluate(json, resultId, scene, { penetration: false });
  for (let pass = 0; base && pass < STAGE1_PASSES && base.cost > 0; pass++) {
    const res = result()!;
    const now = base;
    const proposals = [false, true].map((carry) => stageOneEdits(scene, json, res, now, sizes, carry));
    const proposal = proposals[1];
    let moved = false;
    for (const [share, which] of [
      [1, 1],
      [1, 0],
      [0.5, 1],
      [0.5, 0],
    ] as const) {
      const edits = scale(proposals[which], share).filter((e) => withinTotal(origin, json, resultId, [e], sizes));
      const copy = edits.length ? applyEdits(json, resultId, edits, sizes) : undefined;
      const ev = copy && evaluate(copy, resultId, scene, { penetration: false });
      if (copy && better(ev, base)) {
        applied.push({
          stage: 1,
          result: resultId,
          what: `floor, resting and plant pass ${pass + 1}`,
          edits: edits.map((e) => record(e, res)),
          costBefore: base.cost,
          costAfter: ev!.cost,
        });
        log(
          `stage 1 pass ${pass + 1}: cost ${base.cost.toFixed(4)} -> ${ev!.cost.toFixed(4)} (${edits.length} edits, share ${share})`
        );
        json = copy;
        base = ev!;
        moved = true;
        break;
      }
    }
    if (!moved) {
      log(
        `stage 1 pass ${pass + 1}: ${proposal.length} proposed edits, none improved (cost ${base.cost.toFixed(4)}); ${describeWhy(scene, json, resultId, proposal, base, sizes)}`
      );
      // What no formula explains: probe the root height one failing man at a time.
      const fail = base.readings.find(
        (r) =>
          r.sample.verdict === 'fail' &&
          r.sample.role &&
          r.sample.seconds !== undefined &&
          ['reach', 'support'].includes(r.sample.check)
      );
      const probed =
        fail && probeRoot(scene, json, res, sizes, base, fail.sample.role!, bracket(res, fail.sample.seconds!), log);
      if (!probed) break;
      applied.push({
        stage: 1,
        result: resultId,
        what: 'root height probe',
        edits: probed.edits.map((e) => record(e, res)),
        costBefore: base.cost,
        costAfter: probed.ev.cost,
      });
      json = probed.json;
      base = probed.ev;
    }
  }
  return json;
}

/** The matrix taking authoring axes (forward, up, right) to world axes, by moving the hips and watching the pelvis. */
export function axesMatrix(scene: Scene, json: Json, resultId: string, sizes: Sizes): number[][] {
  const position = (j: Json) => {
    const r = readMove(j);
    if (!r.ok) throw Error('Calibration file does not pass the schema');
    const res = r.move.results.find((x) => x.id === resultId)!;
    const c = scene.castings[0];
    const p = filePlayback(
      { attacker: c.models.attacker.physical.skeleton, defender: c.models.defender.physical.skeleton },
      r.move,
      res
    );
    p.draw(res.poses[0].seconds * 1000);
    return c.models.attacker.physical.skeleton.at('pelvis');
  };
  const v0: Var = { role: 'attacker', pose: 0, part: 'root', axis: 'forward' };
  if (!editable(json, resultId, v0, sizes)) throw Error('The first pose has no editable hips');
  const origin = position(json);
  const columns = AXES.map((axis) => {
    const copy = applyEdits(json, resultId, [{ v: { ...v0, axis }, delta: 0.1 }], sizes)!;
    const p = position(copy);
    return [0, 1, 2].map((i) => (p[i] - origin[i]) / 0.1);
  });
  // rows: world x y z; columns: forward up right
  return [0, 1, 2].map((row) => columns.map((col) => col[row]));
}
/** Authoring delta (forward, up, right) for a world displacement. The columns are orthogonal but not unit length (the
 * hips are measured on the man's own scale), so each is divided by its squared length. */
export function toAuthoring(m: number[][], world: readonly number[]): number[] {
  return [0, 1, 2].map((col) => {
    const len2 = m[0][col] ** 2 + m[1][col] ** 2 + m[2][col] ** 2 || 1;
    return (m[0][col] * world[0] + m[1][col] * world[1] + m[2][col] * world[2]) / len2;
  });
}

interface Violation {
  reading: Reading;
  attackerRegion: Region;
  defenderRegion: Region;
}
const parseRegions = (part: string | undefined): [Region, Region] | undefined => {
  const m = part?.match(/^attacker\.(\w+) × defender\.(\w+)$/);
  return m ? [m[1] as Region, m[2] as Region] : undefined;
};

export function stageTwo(
  scene: Scene,
  start: Json,
  resultId: string,
  log: (s: string) => void,
  applied: Applied[],
  stuck: Set<string>,
  deadline = Infinity
): Json {
  const sizes = sizesOf(scene);
  let json = start;
  const origin = start;
  const matrix = axesMatrix(scene, json, resultId, sizes);
  const skipped = new Set<string>();
  let full = evaluate(json, resultId, scene);
  for (let n = 0; n < STAGE2_EDITS && full && Date.now() < deadline; n++) {
    const res = readMove(json);
    if (!res.ok) break;
    const result = res.move.results.find((x) => x.id === resultId)!;
    const violations: Violation[] = full.readings
      .filter((r) => r.sample.check === 'penetration' && r.sample.verdict === 'fail' && r.sample.separation)
      .map((reading) => ({
        reading,
        ...(() => {
          const p = parseRegions(reading.sample.part);
          return { attackerRegion: p![0], defenderRegion: p![1] };
        })(),
      }))
      .filter((v) => !skipped.has(`${v.reading.sample.seconds}|${v.attackerRegion}|${v.defenderRegion}`))
      .sort((a, b) => (b.reading.sample.measured ?? 0) - (a.reading.sample.measured ?? 0));
    if (!violations.length) break;
    const v = violations[0];
    const s = v.reading.sample;
    const skip = `${s.seconds}|${v.attackerRegion}|${v.defenderRegion}`;
    const keys = bracket(result, s.seconds!);
    const window = windowOf(result, keys);
    const base = evaluate(json, resultId, scene, { window });
    if (!base) break;
    const distance = s.measured! + SEPARATION_MARGIN_M;
    const sep = s.separation!;
    const length = Math.hypot(...sep) || 1;
    const world = sep.map((x) => (x / length) * distance);
    const delta = toAuthoring(matrix, world);
    const moves = (role: Role, part: Part, sign: 1 | -1): Edit[] =>
      keys.flatMap((k) =>
        AXES.map((axis, i): Edit => ({ v: { role, pose: k, part, axis }, delta: sign * delta[i] })).filter(
          (e) => Math.abs(e.delta) > 1e-4 && editable(json, resultId, e.v, sizes)
        )
      );
    const candidates: { what: string; edits: Edit[] }[] = [
      { what: `${v.attackerRegion} limb`, edits: moves('attacker', limbOf(v.attackerRegion), 1) },
      { what: 'attacker root', edits: moves('attacker', 'root', 1) },
      { what: `${v.defenderRegion} limb`, edits: moves('defender', limbOf(v.defenderRegion), -1) },
      { what: 'defender root', edits: moves('defender', 'root', -1) },
    ].filter((c) => c.edits.length && (c.what.endsWith('limb') ? true : true));
    let best: { what: string; edits: Edit[]; json: Json; ev: Evaluation } | undefined;
    // Screen each candidate in the casting that showed the violation (half the cost), then confirm the first that
    // improves in every casting: the file is one set of keys for both.
    const only = [v.reading.casting];
    const screenBase = evaluate(json, resultId, scene, { window, castings: only });
    for (const c of candidates) {
      if (best || !screenBase) break;
      const bounded = spill(c.edits, result.poses.length, SPILL_FRACTION).filter(
        (e) => Math.abs(e.delta) <= MAX_STEP_M && withinTotal(origin, json, resultId, [e], sizes)
      );
      const copy = applyEdits(json, resultId, bounded, sizes);
      const screen = copy && evaluate(copy, resultId, scene, { window, castings: only });
      if (
        !copy ||
        !better(screen, screenBase) ||
        screenBase.cost - screen.cost < MIN_GAIN * Math.max(0, (s.measured ?? 0) - (s.limit ?? 0))
      )
        continue;
      const ev = evaluate(copy, resultId, scene, { window });
      if (better(ev, base)) best = { what: c.what, edits: bounded, json: copy, ev };
    }
    if (!best) {
      skipped.add(skip);
      log(
        `stage 2: no edit clears ${v.attackerRegion} x ${v.defenderRegion} at ${s.seconds!.toFixed(2)} s (${((s.measured ?? 0) * 100).toFixed(1)} cm)`
      );
      continue;
    }
    applied.push({
      stage: 2,
      result: resultId,
      what: `separate ${v.attackerRegion} x ${v.defenderRegion} at ${s.seconds!.toFixed(2)} s by ${best.what} (${((s.measured ?? 0) * 100).toFixed(1)} cm)`,
      edits: best.edits.map((e) => record(e, result)),
      costBefore: base.cost,
      costAfter: best.ev.cost,
    });
    log(
      `stage 2: ${applied.at(-1)!.what}: window cost ${base.cost.toFixed(4)} -> ${best.ev.cost.toFixed(4)} [${best.edits
        .map((e) => fmt(e, result))
        .slice(0, 3)
        .join('; ')}]`
    );
    json = best.json;
    // Only the window changed: keep the readings outside it and take the new ones inside it.
    const [lo, hi] = window;
    const inside = (r: Reading) =>
      r.sample.seconds !== undefined && r.sample.seconds >= lo - 1e-6 && r.sample.seconds <= hi + 1e-6;
    full = summarise([...full.readings.filter((r) => !inside(r)), ...best.ev.readings.filter(inside)]);
  }
  for (const k of skipped) stuck.add(`${resultId}: ${k}`);
  return json;
}

/** Total shift per variable between two files, over every result's poses (for the report). */
export function shiftsBetween(before: Json, after: Json, sizes: Sizes): Solved['shifts'] {
  const out: Solved['shifts'] = [];
  for (const r of after.results as Json[]) {
    const was = resultOf(before, r.id);
    r.poses.forEach((p: Json, k: number) => {
      for (const role of ['attacker', 'defender'] as Role[])
        for (const part of ['root', 'leftHand', 'rightHand', 'leftFoot', 'rightFoot'] as Part[])
          for (const axis of AXES) {
            const v: Var = { role, pose: k, part, axis };
            const a = read(after, r.id, v, sizes),
              b = read(before, r.id, v, sizes);
            if (a !== undefined && b !== undefined && Math.abs(a - b) > 1e-6)
              out.push({ role, pose: p.id, part, axis, total: Math.round((a - b) * 10000) / 10000 });
          }
    });
    void was;
  }
  return out;
}
const resultOf = (json: Json, id: string): Json => json.results.find((r: Json) => r.id === id);
export { magnitude };
