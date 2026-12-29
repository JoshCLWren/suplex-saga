/** Reads a move file: first its shape, then whether it makes sense. Every problem is a sentence. */
import { move, type Move, OUTCOMES, type Result } from './move';
import { matches, problemsIn } from './schema';

const repeated = (values: readonly string[]) => [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];

function resultProblems(result: Result): string[] {
  const at = `result "${result.id}"`;
  const ids = result.poses.map((p) => p.id);
  const out = repeated(ids).map((id) => `${at}: two poses are called "${id}".`);
  if (result.poses[0]?.seconds !== 0) out.push(`${at}: the first pose must be at 0 seconds.`);
  result.poses.forEach((p, i) => {
    const before = result.poses[i - 1];
    if (before && p.seconds <= before.seconds) {
      out.push(`${at}: pose "${p.id}" (${p.seconds}s) must come after "${before.id}" (${before.seconds}s).`);
    }
    for (const who of ['attacker', 'defender'] as const) {
      const man = p[who];
      for (const limb of ['leftHand', 'rightHand', 'leftFoot', 'rightFoot'] as const) {
        const to = man[limb].target;
        if (to.kind === 'space' && to.up < 0) out.push(`${at}, pose "${p.id}": ${who}.${limb} is below the mat.`);
      }
      if (man.hips.up < 0) out.push(`${at}, pose "${p.id}": ${who}.hips are below the mat.`);
    }
  });
  const named = [result.impactPose, ...result.props.flatMap((p) => [p.fromPose, p.toPose])];
  for (const id of named) if (!ids.includes(id)) out.push(`${at}: there is no pose called "${id}".`);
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
    ...file.results.flatMap(resultProblems),
    ...repeated(overrides).map((key) => `sizeOverrides: ${key} appears twice.`),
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
