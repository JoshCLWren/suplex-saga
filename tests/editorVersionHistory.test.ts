import { expect, test } from 'vitest';
import { revisionsToPrune, VERSION_LIMIT, type Revision } from '../tools/moves/editorVersionStore';

const rows = (count: number): Revision[] =>
  Array.from({ length: count }, (_, i) => ({
    revision: count - i,
    time: i,
    status: 'draft' as const,
  }));

test('old snapshots beyond the limit are pruned newest-first', () => {
  const list = rows(50);
  const drop = revisionsToPrune(list);
  expect(drop).toHaveLength(50 - VERSION_LIMIT);
  expect(drop).toEqual(Array.from({ length: 10 }, (_, i) => 10 - i));
  expect(revisionsToPrune(rows(VERSION_LIMIT))).toEqual([]);
});

test('pruning keeps the newest ready version and never deletes unreadable revisions', () => {
  const ready = rows(50).map((row) => (row.revision === 5 ? { ...row, status: 'ready' as const } : row));
  const dropped = revisionsToPrune(ready);
  expect(dropped).not.toContain(5);
  expect(dropped).toEqual([10, 9, 8, 7, 6, 4, 3, 2, 1]);
  const damaged = rows(50).map((row) => (row.revision === 3 ? { ...row, status: 'unreadable' as const } : row));
  expect(revisionsToPrune(damaged)).not.toContain(3);
});
