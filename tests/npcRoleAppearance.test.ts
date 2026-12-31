import { expect, test, vi } from 'vitest';
import type { PoolRow } from '../src/data/openPool';

vi.mock('../src/data/openPool', async (original) => {
  const actual = await original<typeof import('../src/data/openPool')>();
  // A future packed index might contain a reserved NPC. The real filter, not a stubbed
  // exclusion, derives its fighter-only list from this mixed asset catalogue.
  const rows: readonly PoolRow[] = [
    ['darius-mistry', 'Darius Mistry', 0],
    ['vivienne-laurent', 'Vivienne Laurent', 1],
    ['test-fighter', 'Test Fighter', 2],
  ];
  return { ...actual, PACKED_POOL: rows, PACKED_FIGHTER_POOL: actual.fighterPool(rows) };
});

import { generateDeterministicAppearance } from '../src/systems/characterRenderer';

test('deterministic wrestler templates and their shuffle source draw from eligible fighters, not NPC assets', () => {
  const generated = new Set(
    Array.from({ length: 250 }, (_, seed) => generateDeterministicAppearance(seed + 1, 'All-Rounder').model)
  );
  expect(generated).toEqual(new Set(['test-fighter']));
});
