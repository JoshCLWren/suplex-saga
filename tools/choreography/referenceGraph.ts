/** Domain-neutral deterministic resolution of named, explicitly supplied definitions. */
import type { MaterializationBudget } from './materialization';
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
  maxDepth: number,
  get: (id: string, chain: readonly string[], dependency: (id: string) => T) => T
): (id: string) => T {
  const cache = new Map<string, { value: T; depth: number }>();
  function visit(id: string, chain: readonly string[]): { value: T; depth: number } {
    if (chain.includes(id)) throw new Error(`${kind}: cycle ${[...chain, id].join(' -> ')}.`);
    if (chain.length >= maxDepth) throw new Error(`${kind}: nesting exceeds ${maxDepth} at "${id}".`);
    const cached = cache.get(id);
    if (cached !== undefined) {
      if (chain.length + cached.depth > maxDepth) throw new Error(`${kind}: nesting exceeds ${maxDepth} at "${id}".`);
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

/** Index and eagerly validate a closed reference graph, including definitions not selected by a caller.
 * A cached definition retains its absolute depth so identifier order cannot bypass the depth limit.
 */
export function resolveDefinitions<Row extends { id: string }, Value>(
  rows: readonly Row[],
  kind: string,
  maxDepth: number,
  get: (row: Row, dependency: (id: string) => Value) => Value,
  budget?: MaterializationBudget
): (id: string) => Value {
  if (!Number.isSafeInteger(maxDepth) || maxDepth < 1) throw Error(kind + ': invalid depth limit.');
  budget?.spend('definitions', rows.length);
  const byId = index(rows, kind);
  const lookup = resolve<Value>(kind, maxDepth, (id, chain, dependency) => {
    const row = byId.get(id);
    if (!row) throw new Error(`${kind}: missing "${id}" (from ${chain.join(' -> ')}).`);
    return get(row, dependency);
  });
  for (const id of [...byId.keys()].sort()) lookup(id);
  return lookup;
}
