import type { Man } from '../../src/data/moveFile/body';
import type { Move, Result } from '../../src/data/moveFile/move';
import { readMoveTreeWithProvenance } from './treeCompile';
import type { MoveTreeProvenance } from './treeProvenance';
import {
  editSource,
  resetSource,
  sourceRevision,
  type EditedSource,
  type SourceBundle,
  type SourceReceipt,
} from './treeSourceEdit';

export type SourceScope = 'occurrence' | 'shared';
export type SourceRole = 'attacker' | 'defender';
export type SourceSelection = { outcome: Result['id']; key: string; role: SourceRole };
export type SourceView = { bundle: SourceBundle; move: Move; provenance: MoveTreeProvenance };
export function sourceView(bundle: SourceBundle): SourceView {
  const result = readMoveTreeWithProvenance(bundle.tree, bundle.libraries);
  if (!result.ok) throw Error(result.problems.join('; '));
  return { bundle, move: result.move, provenance: result.provenance };
}

export const SOURCE_FIELDS = ['facing', 'pitch', 'roll', 'hips.forward', 'hips.up', 'hips.right'] as const;
export type SourceField = (typeof SOURCE_FIELDS)[number];
export function sourceField(view: SourceView, selection: SourceSelection, field: SourceField) {
  const pose = view.move.results.find((r) => r.id === selection.outcome)?.poses.find((p) => p.id === selection.key);
  const origin = view.provenance.results
    .find((r) => r.id === selection.outcome)
    ?.keys.find((k) => k.id === selection.key);
  if (!pose || !origin) throw Error('Choose a resolved occurrence.');
  const man = pose[selection.role];
  const ownerField = field === 'facing' || field === 'pitch' || field === 'roll' ? field : 'hips';
  const owner = origin.owners[selection.role].find((row) => row.field === ownerField)?.definition;
  if (!owner) throw Error('Resolved field has no source definition.');
  const value =
    field === 'hips.forward'
      ? man.hips.forward
      : field === 'hips.up'
        ? man.hips.up
        : field === 'hips.right'
          ? man.hips.right
          : man[field];
  const replacement = (next: number): Partial<Man> => {
    if (field === 'hips.forward') return { hips: { ...man.hips, forward: next } };
    if (field === 'hips.up') return { hips: { ...man.hips, up: next } };
    if (field === 'hips.right') return { hips: { ...man.hips, right: next } };
    return { [field]: next };
  };
  return { value, owner, shared: view.bundle.tree.poses.some((p) => p.id === owner), replacement };
}

export function proposeSourceEdit(
  view: SourceView,
  selection: SourceSelection,
  field: SourceField,
  value: number,
  scope: SourceScope
): EditedSource {
  const chosen = sourceField(view, selection, field);
  if (chosen.value === value) throw Error('No field change.');
  return editSource(view.bundle, sourceRevision(view.bundle), {
    role: selection.role,
    replace: chosen.replacement(value),
    scope: scope === 'shared' ? { kind: 'shared', definition: chosen.owner } : { kind: 'occurrence', selection },
  });
}

export function treeSourceSession(initial: SourceBundle, revision: number | null) {
  let view = sourceView(initial),
    storedRevision = revision,
    saved = sourceRevision(initial);
  const undo: SourceReceipt[] = [];
  return {
    current: () => view,
    revision: () => storedRevision,
    dirty: () => sourceRevision(view.bundle) !== saved,
    observe(next: number) {
      storedRevision = next;
      saved = sourceRevision(view.bundle);
    },
    apply(edit: EditedSource) {
      if (sourceRevision(view.bundle) !== sourceRevision(edit.receipt.before))
        throw Error('Stale proposal; preview again.');
      view = sourceView(edit.source);
      undo.push(edit.receipt);
      return view;
    },
    reset() {
      const receipt = undo.at(-1);
      if (!receipt) throw Error('No source edit to undo in this session.');
      view = sourceView(resetSource(view.bundle, receipt).source);
      undo.pop();
      return view;
    },
    canReset: () => undo.length > 0,
  };
}
