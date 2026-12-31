import { expect, test } from 'vitest';
import { matches } from '../src/data/moveFile/schema';
import { moveTree, moveLibrary } from '../tools/moves/treeSpec';
import source from '../move-trees/examples/camel_clutch.tree.json';
import library from '../move-trees/examples/camel_clutch.library.json';
import { editSource, resetSource, sourceRevision, type SourceBundle } from '../tools/moves/treeSourceEdit';
import { readMoveTreeWithProvenance } from '../tools/moves/treeCompile';
function bundle(): SourceBundle {
  if (!matches(moveTree, source) || !matches(moveLibrary, library)) throw Error('invalid fixture');
  return structuredClone({ tree: source, libraries: [library] });
}
test('local shared-segment occurrence creates one inherited pose and cloned segment only; other outcomes remain exact', () => {
  const doc = bundle(),
    rev = sourceRevision(doc),
    raw = readMoveTreeWithProvenance(doc.tree, doc.libraries);
  if (!raw.ok) throw Error(raw.problems.join('; '));
  const selected = raw.provenance.results[0].keys.find((k) => k.origin.path.length > 1)!;
  const sel = { outcome: raw.provenance.results[0].id, key: selected.id };
  const old = raw.move.results[0].poses.find((p) => p.id === selected.id)!;
  const edit = editSource(doc, rev, {
    scope: { kind: 'occurrence', selection: sel },
    role: 'attacker',
    replace: { head: { nod: old.attacker.head.nod + 2, turn: old.attacker.head.turn } },
  });
  expect(edit.receipt.changed).toEqual([sel]);
  expect(edit.source.libraries).toEqual(doc.libraries);
  expect(edit.source.tree.poses.slice(0, doc.tree.poses.length)).toEqual(doc.tree.poses);
  expect(edit.source.tree.poses.at(-1)).toMatchObject({ kind: 'inherit', base: selected.origin.pose });
  expect(edit.explicit.results.slice(1)).toEqual(raw.move.results.slice(1));
  expect(edit.explicit.status).toBe('draft');
  expect(sourceRevision(doc)).toEqual(rev);
  expect(resetSource(edit.source, edit.receipt).source).toEqual(doc);
  expect(() =>
    editSource(edit.source, rev, {
      scope: { kind: 'occurrence', selection: sel },
      role: 'attacker',
      replace: { head: { nod: 0, turn: 0 } },
    })
  ).toThrow('revision conflict');
  const changed = structuredClone(edit.source);
  changed.tree.name += ' later';
  expect(() => resetSource(changed, edit.receipt)).toThrow('revision conflict');
});
test('explicit shared definition change reports all changed consumers and never edits a shared library implicitly', () => {
  const doc = bundle(),
    rev = sourceRevision(doc);
  const definition = doc.tree.poses.find((p) => p.kind === 'inherit')!;
  const replace = { head: { nod: 7, turn: 2 } };
  const edit = editSource(doc, rev, {
    scope: { kind: 'shared', definition: definition.id },
    role: 'attacker',
    replace,
  });
  expect(edit.receipt.changed.length).toBeGreaterThan(0);
  expect(edit.source.libraries).toEqual(doc.libraries);
  expect(edit.source.tree.segments).toEqual(doc.tree.segments);
  expect(() =>
    editSource(doc, rev, {
      scope: { kind: 'shared', definition: doc.libraries[0].poses[0].id },
      role: 'attacker',
      replace,
    })
  ).toThrow('library source is read-only');
});

test('explicit shared edit reports changes across outcomes while unselected source definitions stay intact', () => {
  const doc = bundle();
  const selected = doc.libraries[0].poses.find((p) => p.id === 'clutch_ready')!;
  doc.tree.poses.push(selected);
  doc.libraries[0].poses = doc.libraries[0].poses.filter((p) => p.id !== selected.id);
  const rev = sourceRevision(doc);
  const proposal = editSource(doc, rev, {
    scope: { kind: 'shared', definition: selected.id },
    role: 'attacker',
    replace: { head: { nod: 17, turn: 4 } },
  });
  expect(new Set(proposal.receipt.changed.map((x) => x.outcome)).size).toBeGreaterThan(1);
  expect(proposal.source.libraries).toEqual(doc.libraries);
  expect(proposal.source.tree.poses.filter((p) => p.id !== selected.id)).toEqual(
    doc.tree.poses.filter((p) => p.id !== selected.id)
  );
  expect(sourceRevision(doc)).toEqual(rev);
});
