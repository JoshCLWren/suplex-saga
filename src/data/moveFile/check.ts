/** Reads a move file: first its shape, then whether it makes sense. Every problem is a sentence. */
import type { Man } from './body';
import { move, type Move, type Result, OUTCOMES, SIZES } from './move';
import { headTrackProblems } from './headTracks';
import { manFor, plantProblems } from './plants';
import { matches, problemsIn } from './schema';

const repeated = (values: readonly string[]) => [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];

const LIMBS = ['leftHand', 'rightHand', 'leftFoot', 'rightFoot'] as const;
/** A man starting this high, in metres, is up on the turnbuckle. */
const PERCHED = 1.2;

function manProblems(man: Man, at: string): string[] {
  const under = LIMBS.filter((limb) => {
    const to = man[limb].target;
    return to.kind === 'space' && to.up < 0;
  }).map((limb) => `${at}.${limb} is below the mat.`);
  return man.hips.up < 0 ? [...under, `${at}.hips are below the mat.`] : under;
}

function resultProblems(result: Result, category: Move['category']): string[] {
  const at = `result "${result.id}"`;
  const ids = result.poses.map((p) => p.id);
  const order = (id: string) => ids.indexOf(id);
  const out = repeated(ids).map((id) => `${at}: two poses are called "${id}".`);
  if (result.poses[0]?.seconds !== 0) out.push(`${at}: the first pose must be at 0 seconds.`);
  result.poses.forEach((p, i) => {
    const before = result.poses[i - 1];
    if (before && p.seconds <= before.seconds) {
      out.push(`${at}: pose "${p.id}" (${p.seconds}s) must come after "${before.id}" (${before.seconds}s).`);
    }
    for (const who of ['attacker', 'defender'] as const) {
      out.push(...manProblems(p[who], `${at}, pose "${p.id}": ${who}`));
    }
  });
  if (result.id === 'hit' && !result.impact) out.push(`${at}: a hit needs an impact.`);
  if (result.heldPose !== null) {
    if (!ids.includes(result.heldPose)) out.push(`${at}: there is no pose called "${result.heldPose}".`);
    else if (order(result.heldPose) === ids.length - 1) out.push(`${at}: add the release poses after the held pose.`);
  }
  if (result.heldLoopFrom !== undefined) {
    const loop = order(result.heldLoopFrom);
    if (
      category !== 'hold' ||
      result.id !== 'hit' ||
      !result.impact ||
      !result.heldPose ||
      loop <= order(result.impact.pose) ||
      loop < 0 ||
      loop >= order(result.heldPose)
    )
      out.push(
        `${at}: heldLoopFrom must name an already-locked pose strictly after impact and before heldPose of a submission hit.`
      );
  }
  const spans = [...result.props, ...result.contacts];
  const named = [...(result.impact ? [result.impact.pose] : []), ...spans.flatMap((s) => [s.fromPose, s.toPose])];
  for (const id of new Set(named)) if (!ids.includes(id)) out.push(`${at}: there is no pose called "${id}".`);
  for (const [kind, list] of [
    ['props', result.props],
    ['contacts', result.contacts],
  ] as const) {
    out.push(...repeated(list.map((s) => s.id)).map((id) => `${at}: two ${kind} are called "${id}".`));
    for (const span of list) {
      if (order(span.fromPose) > order(span.toPose)) {
        out.push(`${at}, "${span.id}": toPose "${span.toPose}" comes before fromPose "${span.fromPose}".`);
      }
    }
  }
  for (const prop of result.props) {
    const at2 = `${at}, "${prop.id}"`;
    out.push(...repeated(prop.angles.map((a) => a.id)).map((id) => `${at2}: two angles for pose "${id}".`));
    for (const angle of prop.angles) {
      const i = order(angle.id);
      if (i < 0 || i < order(prop.fromPose) || i > order(prop.toPose)) {
        out.push(`${at2}: angle pose "${angle.id}" is not between fromPose and toPose.`);
      }
    }
  }
  return out;
}

/** The category and the positions must agree with where the men begin. */
function startProblems(file: Move): string[] {
  const top = file.rules.foe.includes('on_top_rope');
  const out = top === (file.category === 'toprope') ? [] : ['category "toprope" and foe "on_top_rope" go together.'];
  for (const result of file.results) {
    const first = result.poses[0];
    if (!first) continue;
    const at = `result "${result.id}", pose "${first.id}"`;
    // Every pairing of sizes: an override may move him at the start.
    const perched = SIZES.flatMap((a) =>
      SIZES.map((d) => {
        const { hips } = manFor(file, result, first, 'attacker', a, d);
        return { high: hips.up >= PERCHED, onCorner: hips.from === 'corner' };
      })
    );
    if (file.category === 'diving' && perched.some((p) => !p.high || !p.onCorner)) {
      out.push(
        `${at}: a diving move starts with the attacker on the turnbuckle: hips from "corner", up ${PERCHED} or more.`
      );
    }
    if (file.category !== 'diving' && perched.some((p) => p.high)) {
      out.push(`${at}: the attacker starts up high, which only a diving move does.`);
    }
    if (result.id === 'hit' && file.category === 'hold' && result.heldPose === null) {
      out.push('result "hit": a hold needs a "heldPose".');
    }
  }
  return out;
}

function senseProblems(file: Move): string[] {
  const results = file.results.map((r) => r.id);
  const overrides = file.sizeOverrides.map(
    (o) => `${o.result}/${o.pose}/${o.who} for ${o.attackerSize} on ${o.defenderSize}`
  );
  return [
    ...repeated(results).map((id) => `results: "${id}" appears twice.`),
    ...(file.status === 'ready'
      ? OUTCOMES.filter((o) => !results.includes(o)).map((o) => `results: a ready move needs a "${o}" result.`)
      : []),
    ...(file.rules.foe.length ? [] : ['rules.foe: name at least one position.']),
    ...repeated(file.rules.foe).map((stance) => `rules.foe: "${stance}" appears twice.`),
    ...file.results.flatMap((result) => resultProblems(result, file.category)),
    ...startProblems(file),
    ...headTrackProblems(file),
    ...plantProblems(file),
    ...repeated(overrides).map((key) => `sizeOverrides: ${key} appears twice.`),
    ...file.sizeOverrides.flatMap((o) => manProblems(o.man, `sizeOverrides ${o.result}/${o.pose}: ${o.who}`)),
    ...file.sizeOverrides
      .filter((o) => !file.results.some((r) => r.id === o.result && r.poses.some((p) => p.id === o.pose)))
      .map((o) => `sizeOverrides: result "${o.result}" has no pose "${o.pose}".`),
  ];
}

export type Read = { ok: true; move: Move } | { ok: false; problems: string[] };

export function readMove(value: unknown): Read {
  if (!matches(move, value)) return { ok: false, problems: problemsIn(move.spec, value) };
  const problems = senseProblems(value);
  return problems.length ? { ok: false, problems } : { ok: true, move: value };
}
