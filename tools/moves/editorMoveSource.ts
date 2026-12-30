import { readEditableMove } from './editorDraftRead';
import type { Move } from '../../src/data/moveFile/move';
import type { VersionStore, Revision } from './editorVersionStore';

/** Resolve a move again on each selection. A saved override, including a newly created ID, outranks bundled content. */
export const unavailableRevision = (r: Revision) => r.status === 'unreadable' || r.status === 'unsafe';

const observed = new WeakMap<Move, number | null>();
const unread = new Map<string, Set<number>>();
/** The raw history head seen at the moment this exact source snapshot was resolved. */
export const sourceRevision = (doc: Move) => observed.get(doc);
/** Listed revisions that threw when the editor tried to read them. Keyed by move so a derived edit keeps them. */
export const unreadableReads = (doc: Move): readonly number[] => [...(unread.get(doc.id) ?? [])];
/** Keep a failed read visible through later edits of the same move until a new verified read succeeds. */
export const recordUnreadableRead = (doc: Move, revision: number) => {
  const set = unread.get(doc.id) ?? new Set<number>();
  set.add(revision);
  unread.set(doc.id, set);
};
export const resolvedUnreadableRead = (doc: Move, revision: number) => {
  const set = unread.get(doc.id);
  if (!set) return;
  set.delete(revision);
  if (!set.size) unread.delete(doc.id);
};

export type MoveSource = (id: string) => Promise<Move>;
async function bundled(id: string): Promise<unknown> {
  const response = await fetch('/moves/' + encodeURIComponent(id) + '.json');
  if (!response.ok) throw Error('Move unavailable: ' + id);
  return response.json();
}
export function editorMoveSource(store: VersionStore, bundle: (id: string) => Promise<unknown> = bundled): MoveSource {
  const originals = new Map<string, Move>();
  return async (id) => {
    if (!/^[a-z][a-z0-9_]*$/.test(id)) throw Error('Invalid move ID: ' + id);
    let rows: Revision[] = [];
    let listUnavailable = false;
    try {
      rows = await store.list(id);
    } catch {
      // Restricted or broken local storage must not stop the editor opening bundled moves.
      // Saving still reports its own failure, and no history is claimed to exist.
      listUnavailable = true;
    }
    // Editing can leave a draft breaking a rule. Reopen the newest navigable draft
    // even if it has no valid predecessor or bundled original.
    // Keep damaged entries in history; the editor warns when it reopens an older readable version.
    let checked: ReturnType<typeof readEditableMove> | undefined;
    const failed: number[] = [];
    for (const row of rows) {
      if (unavailableRevision(row)) continue;
      try {
        checked = readEditableMove(await store.read(id, row.revision));
      } catch {
        // A row that cannot be read must not block a newer/older readable version.
        failed.push(row.revision);
        continue;
      }
      if (checked.ok) break;
    }
    if (!checked?.ok) {
      let original: unknown;
      try {
        original = originals.get(id) ?? (await bundle(id));
      } catch (e) {
        if (listUnavailable || failed.length || rows.some(unavailableRevision)) {
          const reasons = [
            listUnavailable ? 'local history is unavailable' : '',
            rows.some((r) => r.status === 'unreadable') ? 'unreadable history is preserved' : '',
            rows.some((r) => r.status === 'unsafe') ? 'unsafe timeline history is preserved' : '',
            failed.length ? failed.length + ' saved version(s) could not be read' : '',
          ]
            .filter(Boolean)
            .join('; ');
          throw Error('No readable version of ' + id + '; ' + reasons + '. Import a valid JSON file to recover.');
        }
        throw e;
      }
      checked = readEditableMove(original);
      if (checked.ok) originals.set(id, checked.move);
    }
    if (!checked.ok) throw Error(checked.problems.join('\n'));
    if (checked.move.id !== id) throw Error('Wrong move returned for ' + id);
    const snapshot = structuredClone(checked.move);
    observed.set(snapshot, rows[0]?.revision ?? null);
    if (failed.length) unread.set(id, new Set(failed));
    else unread.delete(id);
    return snapshot;
  };
}
