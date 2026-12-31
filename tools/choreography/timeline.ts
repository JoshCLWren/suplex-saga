/** Author-time ordered key and section expansion. No body, rig, contact or game assumptions. */
import { resolveDefinitions } from './referenceGraph';

export type TimelineEntry<Ease> =
  | { kind: 'key'; id: string; seconds: number; ease: Ease; pose: string }
  | { kind: 'segment'; ref: string; offset?: number; prefix?: string };

export type Section<Ease> = { id: string; timeline: readonly TimelineEntry<Ease>[] };
export type ResolvedKey<Payload, Ease> = { id: string; seconds: number; ease: Ease; payload: Payload };

export type TimelineLimits = { maxDepth: number; maxKeys: number; minSeconds: number; maxSeconds: number };

/** A payload stays separate from key identity/timing; consumers own its roles, fields and semantic validation. */
export function compileSections<Payload, Ease>(
  rows: readonly Section<Ease>[],
  pose: (id: string) => Payload,
  limits: TimelineLimits
) {
  type Key = ResolvedKey<Payload, Ease>;
  const segment = resolveDefinitions<Section<Ease>, readonly Key[]>(
    rows,
    'segments',
    limits.maxDepth,
    (row, dependency) => {
      if (!row.timeline.length) throw new Error(`segments: empty segment "${row.id}".`);
      return timeline(row.timeline, dependency);
    }
  );

  function timeline(entries: readonly TimelineEntry<Ease>[], section: (id: string) => readonly Key[] = segment): Key[] {
    const keys: Key[] = [];
    const ids = new Set<string>();
    for (const entry of entries) {
      const next =
        entry.kind === 'key'
          ? [{ id: entry.id, seconds: entry.seconds, ease: entry.ease, payload: pose(entry.pose) }]
          : section(entry.ref).map((key) => ({
              ...key,
              id: entry.prefix ? `${entry.prefix}_${key.id}` : key.id,
              seconds: key.seconds + (entry.offset ?? 0),
            }));
      if (keys.length + next.length > limits.maxKeys)
        throw new Error(`timeline: more than ${limits.maxKeys} expanded keys.`);
      for (const key of next) {
        if (ids.has(key.id)) throw new Error(`timeline: duplicate key "${key.id}" after segment expansion.`);
        if (
          !Number.isFinite(key.seconds) ||
          key.seconds < limits.minSeconds ||
          key.seconds > limits.maxSeconds ||
          (keys.length && key.seconds <= keys[keys.length - 1].seconds)
        )
          throw new Error(`timeline: key "${key.id}" time ${key.seconds} is out of range or not strictly increasing.`);
        ids.add(key.id);
        keys.push(structuredClone(key));
      }
    }
    return keys;
  }
  return (entries: readonly TimelineEntry<Ease>[]): Key[] => timeline(entries);
}
