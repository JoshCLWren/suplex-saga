import { expect, test } from 'vitest';
import tree from '../move-trees/examples/camel_clutch.tree.json';
import library from '../move-trees/examples/camel_clutch.library.json';
import original from '../moves/camel_clutch.json';
import { sourceBundle } from '../tools/moves/editorTreeSourceStore';
import {
  proposeSourceEdit,
  sourceField,
  treeSourceSession,
  type SourceSelection,
} from '../tools/moves/editorTreeSourceSession';

const selection: SourceSelection = { outcome: 'hit', key: 'ready', role: 'attacker' };
function source() {
  const b = sourceBundle({ tree, libraries: [library] });
  if (!b) throw Error('Invalid source fixture');
  return structuredClone(b);
}

test('local inherited field preview is non-mutating, scoped, and resets exact inheritance', () => {
  const initial = source();
  const session = treeSourceSession(initial, null);
  const field = sourceField(session.current(), selection, 'pitch');
  expect(field.shared).toBe(false);
  const proposal = proposeSourceEdit(session.current(), selection, 'pitch', field.value + 3, 'occurrence');
  expect(proposal.receipt.changed).toEqual([{ outcome: 'hit', key: 'ready' }]);
  expect(session.current().move).toEqual(original);
  const edited = session.apply(proposal);
  expect(session.dirty()).toBe(true);
  expect(edited.move.results.slice(1)).toEqual(original.results.slice(1));
  expect(edited.bundle.libraries).toEqual(initial.libraries);
  expect(edited.bundle.tree.poses.at(-1)?.kind).toBe('inherit');
  expect(() => session.apply(proposal)).toThrow('Stale proposal');
  expect(session.reset().bundle).toEqual(initial);
  expect(session.dirty()).toBe(false);
  expect(session.current().move).toEqual(original);
});

test('shared embedded source previews consumers in several outcomes before applying', () => {
  const initial = source();
  const first = initial.libraries[0].poses.find((p) => p.id === 'clutch_ready');
  if (!first) throw Error('Missing shared pose');
  initial.tree.poses.push(first);
  initial.libraries[0].poses = initial.libraries[0].poses.filter((p) => p.id !== first.id);
  const session = treeSourceSession(initial, 17);
  const f = sourceField(session.current(), selection, 'pitch');
  expect(f.shared).toBe(true);
  const p = proposeSourceEdit(session.current(), selection, 'pitch', f.value + 3, 'shared');
  expect(new Set(p.receipt.changed.map((k) => k.outcome)).size).toBe(3);
  expect(session.current().move).toEqual(original);
  session.apply(p);
  expect(session.revision()).toBe(17);
  session.observe(18);
  expect(session.revision()).toBe(18);
  expect(session.dirty()).toBe(false);
});
