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
