import { readMove } from '../../src/data/moveFile/check';
import type { Move, Result } from '../../src/data/moveFile/move';

export function retime(doc: Move, outcome: string, key: string, requested: number): Move {
  const r = doc.results.find((v) => v.id === outcome);
  const i = r?.poses.findIndex((p) => p.id === key) ?? -1;
  if (!r || i <= 0 || !Number.isFinite(requested)) return doc;
  const before = r.poses[i - 1].seconds,
    after = r.poses[i + 1]?.seconds;
  const ms = (seconds: number) => Math.round(seconds * 1000);
  const lo = (ms(before) + 1) / 1000;
  const hi = after === undefined ? 30 : (ms(after) - 1) / 1000;
  if (lo > hi || lo <= before || (after !== undefined && hi >= after)) return doc;
  const seconds = Math.max(lo, Math.min(hi, Math.round(requested * 1000) / 1000));
  if (seconds === r.poses[i].seconds) return doc;
  return replace(doc, r, { ...r, poses: r.poses.map((p, n) => (n === i ? { ...p, seconds } : p)) });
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
