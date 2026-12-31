import { requireSharedPoseClock } from '../../src/data/moveFile/headTracks';
import { manBetween } from './editorMix';
import { editOutcome } from './editorOutcome';
import { readMove } from '../../src/data/moveFile/check';
import { SIZES, type Move, type Result } from '../../src/data/moveFile/move';
import { pairGeometry, sizeForScale, type PairSizes } from './editorPairGeometry';
import { momentAt } from '../../src/data/moveFile/sample';
import { ROLES } from '../../src/data/moveFile/body';

/** Changes the pause before `key`. Every later key moves with it, so their own pauses stay as they were. */
export function retime(doc: Move, outcome: string, key: string, requested: number): Move {
  const r = doc.results.find((v) => v.id === outcome);
  const i = r?.poses.findIndex((p) => p.id === key) ?? -1;
  if (!r || i <= 0 || !Number.isFinite(requested)) return doc;
  requireSharedPoseClock(r);
  const from = r.poses[i].seconds,
    last = r.poses[r.poses.length - 1].seconds;
  const before = r.poses[i - 1].seconds;
  const lower = Math.round(before * 1000);
  const lo = (lower / 1000 > before ? lower : lower + 1) / 1000;
  const limit = 30 - (last - from);
  if (lo > limit) return doc;
  const moved = Math.max(lo, Math.min(limit, Math.round(requested * 1000) / 1000));
  if (moved === from) return doc;
  // Move the whole suffix by one delta, rather than rounding each key independently.
  const poses = r.poses.map((p, n) => (n < i ? p : { ...p, seconds: Math.min(30, moved + (p.seconds - from)) }));
  if (poses.some((p, n) => n > 0 && p.seconds <= poses[n - 1].seconds)) return doc;
  return replace(doc, r, { ...r, poses });
}

/** Removes one moment. Grips and props that started or ended on it shrink to the moment beside it. */
export function removeKey(doc: Move, outcome: string, key: string): Move {
  const r = doc.results.find((v) => v.id === outcome);
  const i = r?.poses.findIndex((p) => p.id === key) ?? -1;
  if (!r || i < 0) throw new Error('Select a step first');
  requireSharedPoseClock(r);
  if (i === 0) throw new Error('The first step is where the move starts, so it stays');
  if (r.impact?.pose === key) throw new Error('This step is the impact. Set impact on another step first');
  if (r.heldPose === key) throw new Error('The hold or pin stays on this step, so it cannot be deleted');
  if (r.heldLoopFrom === key) throw new Error('Clear or change the wrench-loop start before deleting this step');
  const poses = r.poses.filter((p) => p.id !== key);
  const at = new Map(poses.map((p, n) => [p.id, n]));
  const shrink = <T extends { fromPose: string; toPose: string }>(span: T): T[] => {
    if (span.fromPose === key && span.toPose === key) return [];
    const fromPose = span.fromPose === key ? (poses[i]?.id ?? '') : span.fromPose;
    const toPose = span.toPose === key ? poses[i - 1].id : span.toPose;
    return (at.get(fromPose) ?? Infinity) <= (at.get(toPose) ?? -1) ? [{ ...span, fromPose, toPose }] : [];
  };
  const next = replace(doc, r, {
    ...r,
    poses,
    contacts: r.contacts.flatMap(shrink),
    props: r.props.flatMap(shrink).map((p) => ({ ...p, angles: p.angles.filter((a) => a.id !== key) })),
  });
  const cut = { ...next, sizeOverrides: next.sizeOverrides.filter((o) => o.result !== outcome || o.pose !== key) };
  const checked = readMove(cut);
  // A draft that already has problems can still lose a step; a sound one must stay sound.
  if (!checked.ok && readMove(doc).ok) throw new Error('Cannot delete this step: ' + checked.problems.join('; '));
  return cut;
}

/** Adds a moment at `requested`, posed as the move looks there, ready to be changed. */
export function addKey(
  doc: Move,
  outcome: string,
  requested: number,
  scales: readonly [number, number] = [1, 1],
  current: PairSizes = [sizeForScale(scales[0]), sizeForScale(scales[1])]
): { move: Move; key: string } {
  const r = doc.results.find((v) => v.id === outcome);
  if (!r || !r.poses.length || !Number.isFinite(requested)) throw new Error('Open a move first');
  requireSharedPoseClock(r);
  const taken = (t: number) => r.poses.some((p) => Math.abs(p.seconds - t) < 0.0015);
  let seconds = Math.round(Math.max(0, Math.min(30, requested)) * 1000) / 1000;
  if (taken(seconds)) {
    const next = r.poses.find((p) => p.seconds > seconds + 0.0015)?.seconds;
    seconds = Math.round((next === undefined ? seconds + 0.2 : (seconds + next) / 2) * 1000) / 1000;
  }
  if (taken(seconds) || seconds > 30) throw new Error('No room for a step here. Move the next one later first');
  // Easing belongs to the destination, not the nearest pose. Keep the same easing style when splitting.
  // A nonlinear curve usually cannot be divided exactly using only the five named eases.
  const destination = r.poses.find((p) => p.seconds > seconds) ?? r.poses[r.poses.length - 1];
  const authored = momentAt({ ...doc, sizeOverrides: [] }, r, seconds, 'medium', 'medium');
  const geometry = (who: (typeof ROLES)[number], wanted: PairSizes = current) =>
    pairGeometry(doc.category, who, scales, current, wanted);
  const now = {
    attacker: manBetween(authored.from.attacker, authored.to.attacker, authored.share, geometry('attacker')),
    defender: manBetween(authored.from.defender, authored.to.defender, authored.share, geometry('defender')),
  };
  let n = 1;
  while (r.poses.some((p) => p.id === 'step_' + n)) n++;
  const key = 'step_' + n;
  const poses = [...r.poses, { ...now, id: key, seconds, ease: destination.ease }].sort(
    (a, b) => a.seconds - b.seconds
  );
  const copies: Move['sizeOverrides'] = [];
  for (const attackerSize of SIZES)
    for (const defenderSize of SIZES) {
      const pair = momentAt(doc, r, seconds, attackerSize, defenderSize);
      for (const who of ROLES) {
        const man = manBetween(pair.from[who], pair.to[who], pair.share, geometry(who, [attackerSize, defenderSize]));
        if (JSON.stringify(man) !== JSON.stringify(now[who]))
          copies.push({ result: r.id, pose: key, who, attackerSize, defenderSize, man });
      }
    }
  const move = replace(doc, r, { ...r, poses });
  return { move: { ...move, sizeOverrides: [...doc.sizeOverrides, ...copies] }, key };
}

function replace(doc: Move, old: Result, next: Result): Move {
  return { ...doc, status: 'draft', results: doc.results.map((r) => (r === old ? next : r)) };
}

export function markImpact(doc: Move, outcome: string, key: string): Move {
  const r = doc.results.find((v) => v.id === outcome);
  if (!r || !r.poses.some((p) => p.id === key) || r.impact?.pose === key) return doc;
  return editOutcome(doc, outcome, { kind: 'impact', pose: key });
}

export function markReady(doc: Move): Move {
  const checked = readMove({ ...doc, status: 'ready' });
  if (!checked.ok) throw new Error(checked.problems.join('\n'));
  return doc.status === 'ready' ? doc : checked.move;
}

/** Scrubbing onto (or within the slider's resolution of) an existing key edits that key. */
export function dragKeyAt(
  doc: Move,
  result: Result,
  seconds: number,
  scales: readonly [number, number] = [1, 1],
  current?: PairSizes
) {
  const existing = result.poses.find((p) => Math.abs(p.seconds - seconds) < 0.0015);
  const { move, key } = existing ? { move: doc, key: existing.id } : addKey(doc, result.id, seconds, scales, current);
  const pose = move.results.find((r) => r.id === result.id)?.poses.find((p) => p.id === key);
  if (!pose) throw Error('Could not select a step');
  return { move, key, seconds: pose.seconds };
}
