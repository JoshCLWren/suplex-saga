import { manBetween } from './editorMix';
import { readMove } from '../../src/data/moveFile/check';
import type { Move, Result } from '../../src/data/moveFile/move';

/** Changes the pause before `key`. Every later key moves with it, so their own pauses stay as they were. */
export function retime(doc: Move, outcome: string, key: string, requested: number): Move {
  const r = doc.results.find((v) => v.id === outcome);
  const i = r?.poses.findIndex((p) => p.id === key) ?? -1;
  if (!r || i <= 0 || !Number.isFinite(requested)) return doc;
  const from = r.poses[i].seconds,
    last = r.poses[r.poses.length - 1].seconds;
  const lo = (Math.floor(r.poses[i - 1].seconds * 1000) + 1) / 1000;
  const hi = Math.floor((30 - (last - from)) * 1000) / 1000;
  if (lo > hi) return doc;
  const delta = Math.max(lo, Math.min(hi, Math.round(requested * 1000) / 1000)) - from;
  if (Math.abs(delta) < 0.0005) return doc;
  const shift = (seconds: number) => Math.round((seconds + delta) * 1000) / 1000;
  return replace(doc, r, { ...r, poses: r.poses.map((p, n) => (n < i ? p : { ...p, seconds: shift(p.seconds) })) });
}

/** Removes one moment. Grips and props that started or ended on it shrink to the moment beside it. */
export function removeKey(doc: Move, outcome: string, key: string): Move {
  const r = doc.results.find((v) => v.id === outcome);
  const i = r?.poses.findIndex((p) => p.id === key) ?? -1;
  if (!r || i < 0) throw new Error('Select a step first');
  if (i === 0) throw new Error('The first step is where the move starts, so it stays');
  if (r.impact?.pose === key) throw new Error('This step is the impact. Set impact on another step first');
  if (r.heldPose === key) throw new Error('The hold or pin stays on this step, so it cannot be deleted');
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

/** Selects the step at `seconds`, adding one there first when needed. */
export function dragKeyAt(doc: Move, result: Result, seconds: number) {
  const existing = result.poses.find((p) => Math.abs(p.seconds - seconds) < 0.0015);
  const { move, key } = existing ? { move: doc, key: existing.id } : addKey(doc, result.id, seconds);
  const pose = move.results.find((r) => r.id === result.id)?.poses.find((p) => p.id === key);
  if (!pose) throw Error('Could not select a step');
  return { move, key, seconds: pose.seconds };
}

/** Adds a moment at `requested`, posed as the move looks there, ready to be changed. */
export function addKey(doc: Move, outcome: string, requested: number): { move: Move; key: string } {
  const r = doc.results.find((v) => v.id === outcome);
  if (!r || !r.poses.length || !Number.isFinite(requested)) throw new Error('Open a move first');
  const taken = (t: number) => r.poses.some((p) => Math.abs(p.seconds - t) < 0.0015);
  let seconds = Math.round(Math.max(0, Math.min(30, requested)) * 1000) / 1000;
  if (taken(seconds)) {
    const next = r.poses.find((p) => p.seconds > seconds + 0.0015)?.seconds;
    seconds = Math.round((next === undefined ? seconds + 0.2 : (seconds + next) / 2) * 1000) / 1000;
  }
  if (taken(seconds) || seconds > 30) throw new Error('No room for a step here. Move the next one later first');
  const near = r.poses.reduce((a, b) => (Math.abs(b.seconds - seconds) < Math.abs(a.seconds - seconds) ? b : a));
  const after = r.poses.find((p) => p.seconds > seconds);
  const before = [...r.poses].reverse().find((p) => p.seconds < seconds) ?? near;
  const share = after ? (seconds - before.seconds) / (after.seconds - before.seconds) : 0;
  const now = after
    ? {
        attacker: manBetween(before.attacker, after.attacker, share),
        defender: manBetween(before.defender, after.defender, share),
      }
    : { attacker: structuredClone(before.attacker), defender: structuredClone(before.defender) };
  let n = 1;
  while (r.poses.some((p) => p.id === 'step_' + n)) n++;
  const key = 'step_' + n;
  const poses = [...r.poses, { ...structuredClone(near), ...now, id: key, seconds }].sort(
    (a, b) => a.seconds - b.seconds
  );
  const copies = doc.sizeOverrides
    .filter((o) => o.result === outcome && o.pose === near.id)
    .map((o) => ({ ...structuredClone(o), pose: key }));
  const move = replace(doc, r, { ...r, poses });
  return { move: { ...move, sizeOverrides: [...doc.sizeOverrides, ...copies] }, key };
}

function replace(doc: Move, old: Result, next: Result): Move {
  return { ...doc, status: 'draft', results: doc.results.map((r) => (r === old ? next : r)) };
}

export function markImpact(doc: Move, outcome: string, key: string): Move {
  const r = doc.results.find((v) => v.id === outcome);
  if (!r || !r.poses.some((p) => p.id === key) || r.impact?.pose === key) return doc;
  return replace(doc, r, {
    ...r,
    impact: { pose: key, sound: r.impact?.sound ?? (r.id === 'miss' ? 'whoosh' : 'hit') },
  });
}

export function markReady(doc: Move): Move {
  const checked = readMove({ ...doc, status: 'ready' });
  if (!checked.ok) throw new Error(checked.problems.join('\n'));
  return doc.status === 'ready' ? doc : checked.move;
}
