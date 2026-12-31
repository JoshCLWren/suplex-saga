/** Explicit whole-operation budget: counts definitions, inspected timeline entries and key materializations.
 * It measures work units, not bytes, memory, wall-clock time or physical validation. */
export type MaterializationCounts = { definitions: number; entries: number; keys: number };
export type MaterializationBudget = {
  spend: (kind: keyof MaterializationCounts, count: number) => void;
  counts: () => MaterializationCounts;
};
export const DEFAULT_MATERIALIZATION_LIMITS: Readonly<MaterializationCounts> = Object.freeze({
  definitions: 10000,
  entries: 50000,
  keys: 50000,
});

export function materializationBudget(
  limits: MaterializationCounts = DEFAULT_MATERIALIZATION_LIMITS
): MaterializationBudget {
  const cap = { ...limits };
  for (const name of ['definitions', 'entries', 'keys'] as const)
    if (!Number.isSafeInteger(cap[name]) || cap[name] < 1) throw Error(`materialization: invalid ${name} limit.`);
  const used: MaterializationCounts = { definitions: 0, entries: 0, keys: 0 };
  return {
    spend(kind, count) {
      if (!Number.isSafeInteger(count) || count < 0 || count > cap[kind] - used[kind])
        throw Error(`materialization: ${kind} budget exceeds ${cap[kind]}.`);
      used[kind] += count;
    },
    counts: () => ({ ...used }),
  };
}
