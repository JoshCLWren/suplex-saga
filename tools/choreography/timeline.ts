/** Author-time ordered key and section expansion. No body, rig, contact or game assumptions. */
import { resolveDefinitions } from './referenceGraph';
import { materializationBudget, type MaterializationBudget } from './materialization';

export type TimelineEntry<Ease> =
  | { kind: 'key'; id: string; seconds: number; ease: Ease; pose: string }
  | { kind: 'segment'; ref: string; offset?: number; prefix?: string };

export type Section<Ease> = { id: string; timeline: readonly TimelineEntry<Ease>[] };
export type ResolvedKey<Payload, Ease> = { id: string; seconds: number; ease: Ease; payload: Payload };
export type Occurrence =
  | { kind: 'section'; container: string | null; ordinal: number; reference: string; offset: number; prefix?: string }
  | { kind: 'key'; container: string | null; ordinal: number; id: string };
export type KeyOrigin = {
  pose: string;
  key: string;
  seconds: number;
  /** Ordered inclusion occurrences ending at the key's definition. Null container = caller's root timeline. */
  path: readonly Occurrence[];
};
export type TracedKey<Payload, Ease> = ResolvedKey<Payload, Ease> & { origin: KeyOrigin };
export type TimelineLimits = { maxDepth: number; maxKeys: number; minSeconds: number; maxSeconds: number };

/** Provenance is a separate sidecar, and a shared budget covers all calls made to this compiled section graph. */
export function compileSectionsWithProvenance<Payload, Ease>(
  rows: readonly Section<Ease>[],
  pose: (id: string) => Payload,
  limits: TimelineLimits,
  budget: MaterializationBudget = materializationBudget()
) {
  if (
    !Number.isSafeInteger(limits.maxKeys) ||
    limits.maxKeys < 1 ||
    !Number.isFinite(limits.minSeconds) ||
    !Number.isFinite(limits.maxSeconds) ||
    limits.maxSeconds < limits.minSeconds
  )
    throw Error('timeline: invalid materialization limits.');
  type Key = TracedKey<Payload, Ease>;
  const segment = resolveDefinitions<Section<Ease>, readonly Key[]>(
    rows,
    'segments',
    limits.maxDepth,
    (row, dependency) => {
      if (!row.timeline.length) throw new Error(`segments: empty segment "${row.id}".`);
      return timeline(row.timeline, row.id, dependency);
    },
    budget
  );

  function timeline(
    entries: readonly TimelineEntry<Ease>[],
    container: string | null,
    section: (id: string) => readonly Key[] = segment
  ): Key[] {
    const keys: Key[] = [];
    const ids = new Set<string>();
    for (const [ordinal, entry] of entries.entries()) {
      budget.spend('entries', 1);
      const reserve = (count: number) => {
        if (keys.length + count > limits.maxKeys)
          throw new Error(`timeline: more than ${limits.maxKeys} expanded keys.`);
        budget.spend('keys', count);
      };
      const push = (key: Key) => {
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
      };
      if (entry.kind === 'key') {
        reserve(1);
        const { id, seconds, ease } = entry;
        push({
          id,
          seconds,
          ease,
          payload: pose(entry.pose),
          origin: { pose: entry.pose, key: id, seconds, path: [{ kind: 'key', container, ordinal, id }] },
        });
      } else {
        const next = section(entry.ref);
        reserve(next.length);
        const occurrence: Occurrence = {
          kind: 'section',
          container,
          ordinal,
          reference: entry.ref,
          offset: entry.offset ?? 0,
          ...(entry.prefix ? { prefix: entry.prefix } : {}),
        };
        for (const key of next)
          push({
            ...key,
            id: entry.prefix ? `${entry.prefix}_${key.id}` : key.id,
            seconds: key.seconds + occurrence.offset,
            origin: { ...key.origin, path: [occurrence, ...key.origin.path] },
          });
      }
    }
    return keys;
  }
  return (entries: readonly TimelineEntry<Ease>[]): Key[] => timeline(entries, null);
}

/** Backward-compatible payload expansion; omit the origin sidecar from each returned key. */
export function compileSections<Payload, Ease>(
  rows: readonly Section<Ease>[],
  pose: (id: string) => Payload,
  limits: TimelineLimits,
  budget?: MaterializationBudget
) {
  const compiled = compileSectionsWithProvenance(rows, pose, limits, budget);
  return (entries: readonly TimelineEntry<Ease>[]): ResolvedKey<Payload, Ease>[] =>
    compiled(entries).map(({ origin: _origin, ...key }) => key);
}
