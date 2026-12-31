/** Pure author-source edit transaction. No game playback imports beyond typed format and checker. */
import type { Man } from '../../src/data/moveFile/body';
import type { Move, Result } from '../../src/data/moveFile/move';
import { readMoveTreeWithProvenance } from './treeCompile';
import type { MoveTree, MoveLibrary, TimelineEntry, NamedPose, Segment } from './treeSpec';

type Role = 'attacker' | 'defender';
export type SourceBundle = { tree: MoveTree; libraries: readonly MoveLibrary[] };
type Selection = { outcome: Result['id']; key: string };
type Scope = { kind: 'occurrence'; selection: Selection } | { kind: 'shared'; definition: string };
export type SourceEdit = { scope: Scope; role: Role; replace: Partial<Man> };
export const sourceRevision = (bundle: SourceBundle): string => JSON.stringify(bundle);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export type ChangedKey = Selection;
export type SourceReceipt = {
  before: SourceBundle;
  afterRevision: string;
  changed: readonly ChangedKey[];
};
export type EditedSource = { source: SourceBundle; explicit: Move; receipt: SourceReceipt };

function compile(bundle: SourceBundle) {
  const read = readMoveTreeWithProvenance(bundle.tree, bundle.libraries);
  if (!read.ok) throw Error(read.problems.join('; '));
  return read;
}

/** IDs are minted only in the editable tree. External libraries remain immutable.
 * The caller may store the full source revision separately from flat game export. */
function freshId(prefix: string, seen: Set<string>) {
  let index = 1;
  while (seen.has(prefix + index)) index++;
  const id = prefix + index;
  seen.add(id);
  return id;
}
function compare(before: Move, after: Move): ChangedKey[] {
  return before.results.flatMap((result, i) =>
    result.poses.flatMap((pose, j) =>
      same(pose, after.results[i]?.poses[j]) ? [] : [{ outcome: result.id, key: pose.id }]
    )
  );
}

export function editSource(bundle: SourceBundle, expectedRevision: string, edit: SourceEdit): EditedSource {
  if (sourceRevision(bundle) !== expectedRevision)
    throw Error('source revision conflict; reopen source before editing');
  if (!Object.keys(edit.replace).length) throw Error('empty source edit');
  const before = compile(bundle);
  const source = structuredClone(bundle);
  source.tree.status = 'draft';
  const seen = new Set(before.provenance.definitions.map((x) => x.id));
  if (edit.scope.kind === 'shared') {
    const definitionId = edit.scope.definition;
    const definition = source.tree.poses.find((p) => p.id === definitionId);
    if (!definition) throw Error('shared edits require an embedded definition; library source is read-only');
    if (definition.kind === 'pose')
      definition[edit.role] = { ...definition[edit.role], ...structuredClone(edit.replace) };
    else definition[edit.role] = { ...definition[edit.role], ...structuredClone(edit.replace) };
  } else {
    const selection = edit.scope.selection;
    const selected = before.provenance.results
      .find((r) => r.id === selection.outcome)
      ?.keys.find((k) => k.id === selection.key);
    if (!selected) throw Error('unknown resolved occurrence');
    const result = source.tree.results.find((r) => r.id === selection.outcome)!;
    const path = selected.origin.path;
    const basePose = selected.origin.pose;
    const poseId = freshId('local_override_', seen);
    const inherited: NamedPose = {
      kind: 'inherit',
      id: poseId,
      base: selected.origin.pose,
      [edit.role]: structuredClone(edit.replace),
    };
    source.tree.poses.push(inherited);
    const definitions = [...source.tree.segments, ...source.libraries.flatMap((l) => l.segments)];
    function rewrite(entries: readonly TimelineEntry[], depth: number): TimelineEntry[] {
      const step = path[depth];
      if (!step) throw Error('missing occurrence path');
      const row = entries[step.ordinal];
      if (!row) throw Error('stale occurrence route');
      let replacement: TimelineEntry;
      if (step.kind === 'key' && row.kind === 'key') {
        if (row.id !== step.id || row.pose !== basePose || depth !== path.length - 1)
          throw Error('stale occurrence key');
        replacement = { ...row, pose: poseId };
      } else if (step.kind === 'section' && row.kind === 'segment') {
        if (row.ref !== step.reference) throw Error('stale occurrence segment');
        const original = definitions.find((s) => s.id === row.ref);
        if (!original) throw Error('missing segment source');
        const clone: Segment = { id: freshId('local_segment_', seen), timeline: rewrite(original.timeline, depth + 1) };
        source.tree.segments.push(clone);
        replacement = { ...row, ref: clone.id };
      } else throw Error('unexpected occurrence route');
      return entries.map((entry, i) => (i === step.ordinal ? replacement : structuredClone(entry)));
    }
    result.timeline = rewrite(result.timeline, 0);
  }
  const after = compile(source);
  const changed = compare(before.move, after.move);
  if (edit.scope.kind === 'occurrence') {
    const selection = edit.scope.selection;
    const expected = structuredClone(before.move.results);
    const key = expected.find((r) => r.id === selection.outcome)!.poses.find((p) => p.id === selection.key)!;
    key[edit.role] = { ...key[edit.role], ...structuredClone(edit.replace) };
    if (!same(expected, after.move.results)) throw Error('local edit altered another occurrence');
  }
  return {
    source,
    explicit: after.move,
    receipt: { before: structuredClone(bundle), afterRevision: sourceRevision(source), changed },
  };
}

/** A reset is conflict-safe: replaying an old snapshot over later changes would erase unrelated source edits.
 * The editor can offer this receipt as a reversible transaction and reject stale reset attempts. */
export function resetSource(bundle: SourceBundle, receipt: SourceReceipt): EditedSource {
  if (sourceRevision(bundle) !== receipt.afterRevision)
    throw Error('source revision conflict; reset would erase newer edits');
  const source = structuredClone(receipt.before),
    after = compile(source);
  return {
    source,
    explicit: after.move,
    receipt: { before: structuredClone(bundle), afterRevision: sourceRevision(source), changed: receipt.changed },
  };
}
