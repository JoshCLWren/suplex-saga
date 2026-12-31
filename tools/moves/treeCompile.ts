/** Resolve authoring references only. The game still reads the existing explicit Move schema. */
import type { Man } from '../../src/data/moveFile/body';
import { readMove, type Read } from '../../src/data/moveFile/check';
import type { Pose, Result } from '../../src/data/moveFile/move';
import { matches, problemsIn } from '../../src/data/moveFile/schema';
import { moveLibrary, moveTree, type MoveLibrary, type NamedPose, type Segment, type TimelineEntry } from './treeSpec';

type Pair = Pick<Pose, 'attacker' | 'defender'>;
const MAX_DEPTH = 64;
const MAX_KEYS = 10000;

function index<T extends { id: string }>(rows: readonly T[], kind: string): Map<string, T> {
  const map = new Map<string, T>();
  for (const row of rows) {
    if (map.has(row.id)) throw new Error(`${kind}: duplicate id "${row.id}".`);
    map.set(row.id, row);
  }
  return map;
}

function resolve<T>(
  kind: string,
  get: (id: string, chain: readonly string[], dependency: (id: string) => T) => T
): (id: string) => T {
  const cache = new Map<string, { value: T; depth: number }>();
  function visit(id: string, chain: readonly string[]): { value: T; depth: number } {
    if (chain.includes(id)) throw new Error(`${kind}: cycle ${[...chain, id].join(' -> ')}.`);
    if (chain.length >= MAX_DEPTH) throw new Error(`${kind}: nesting exceeds ${MAX_DEPTH} at "${id}".`);
    const cached = cache.get(id);
    if (cached !== undefined) {
      if (chain.length + cached.depth > MAX_DEPTH) throw new Error(`${kind}: nesting exceeds ${MAX_DEPTH} at "${id}".`);
      return cached;
    }
    let depth = 1;
    const path = [...chain, id];
    const value = get(id, path, (ref) => {
      const child = visit(ref, path);
      depth = Math.max(depth, child.depth + 1);
      return child.value;
    });
    const entry = { value, depth };
    cache.set(id, entry);
    return entry;
  }
  return (id) => visit(id, []).value;
}

/** One complete replacement per named field; tagged targets, directions and limbs remain atomic. */
function inherit(base: Man, patch?: Partial<Man>): Man {
  return { ...base, ...patch };
}

function compilePoses(rows: readonly NamedPose[]) {
  const byId = index(rows, 'poses');
  const pose = resolve<Pair>('poses', (id, chain, dependency) => {
    const row = byId.get(id);
    if (!row) throw new Error(`poses: missing "${id}" (from ${chain.join(' -> ')}).`);
    if (row.kind === 'pose') return { attacker: row.attacker, defender: row.defender };
    const parent = dependency(row.base);
    return { attacker: inherit(parent.attacker, row.attacker), defender: inherit(parent.defender, row.defender) };
  });
  // Validate even unused library rows, not only the current outcome's ancestors.
  for (const id of [...byId.keys()].sort()) pose(id);
  return pose;
}

function compileTimelines(rows: readonly Segment[], pose: (id: string) => Pair) {
  const byId = index(rows, 'segments');
  const segment = resolve<readonly Pose[]>('segments', (id, chain, dependency) => {
    const row = byId.get(id);
    if (!row) throw new Error(`segments: missing "${id}" (from ${chain.join(' -> ')}).`);
    if (!row.timeline.length) throw new Error(`segments: empty segment "${id}".`);
    return timeline(row.timeline, dependency);
  });

  function timeline(entries: readonly TimelineEntry[], section: (id: string) => readonly Pose[] = segment): Pose[] {
    const keys: Pose[] = [];
    const ids = new Set<string>();
    for (const entry of entries) {
      const next =
        entry.kind === 'key'
          ? [{ id: entry.id, seconds: entry.seconds, ease: entry.ease, ...pose(entry.pose) }]
          : section(entry.ref).map((key) => ({
              ...key,
              id: entry.prefix ? `${entry.prefix}_${key.id}` : key.id,
              seconds: key.seconds + (entry.offset ?? 0),
            }));
      if (keys.length + next.length > MAX_KEYS) throw new Error(`timeline: more than ${MAX_KEYS} expanded keys.`);
      for (const key of next) {
        if (ids.has(key.id)) throw new Error(`timeline: duplicate key "${key.id}" after segment expansion.`);
        if (key.seconds > 30 || (keys.length && key.seconds <= keys[keys.length - 1].seconds))
          throw new Error(`timeline: key "${key.id}" time ${key.seconds} is out of range or not strictly increasing.`);
        ids.add(key.id);
        // A resolved timeline is editable explicit data: no shared mutable pose object between keys/outcomes.
        keys.push(structuredClone(key));
      }
    }
    return keys;
  }
  for (const id of [...byId.keys()].sort()) segment(id);
  return timeline;
}

/** Libraries are supplied explicitly; never consult files or runtime game state here. No last-write-wins. */
export function readMoveTree(value: unknown, libraries: readonly unknown[] = []): Read {
  if (!matches(moveTree, value)) return { ok: false, problems: problemsIn(moveTree.spec, value, 'tree') };
  const valid: MoveLibrary[] = [];
  for (const [i, lib] of libraries.entries()) {
    if (!matches(moveLibrary, lib)) return { ok: false, problems: problemsIn(moveLibrary.spec, lib, `library[${i}]`) };
    valid.push(lib);
  }
  try {
    const { format: _format, poses, segments, results, ...metadata } = value;
    const pose = compilePoses([...valid.flatMap((lib) => lib.poses), ...poses]);
    const timeline = compileTimelines([...valid.flatMap((lib) => lib.segments), ...segments], pose);
    const resolved: Result[] = results.map(({ timeline: refs, ...result }) => {
      try {
        return { ...result, poses: timeline(refs) };
      } catch (error) {
        throw new Error(`result "${result.id}": ${error instanceof Error ? error.message : String(error)}`);
      }
    });
    // Make output independent of input object references, then run the existing strict semantic checker.
    return readMove(structuredClone({ ...metadata, format: '1', results: resolved }));
  } catch (error) {
    return { ok: false, problems: [error instanceof Error ? error.message : String(error)] };
  }
}
