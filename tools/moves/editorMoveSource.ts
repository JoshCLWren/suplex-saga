import { readEditableMove } from './editorDraftRead';
import type { Move } from '../../src/data/moveFile/move';
import type { VersionStore, Revision } from './editorVersionStore';

/** Resolve a move again on each selection. A saved override, including a newly created ID, outranks bundled content. */
export const unavailableRevision = (r: Revision) => r.status === 'unreadable' || r.status === 'unsafe';

const observed = new WeakMap<Move, number | null | undefined>();
interface SourceHistory {
  failed: number[];
  listUnavailable: boolean;
}
const resolved = new WeakMap<Move, SourceHistory>();
const unread = new Map<string, Set<number>>();
const listUnavailable = new Set<string>();
/** The raw history head seen at the moment this exact source snapshot was resolved, or undefined when it could not be listed. */
export const sourceRevision = (doc: Move) => observed.get(doc);
/** Listed revisions that could not be read, kept for later edits of the same move. */
export const unreadableReads = (doc: Move): readonly number[] => [...(unread.get(doc.id) ?? [])];
/** Whether the latest resolution of this move could not list its local history at all. */
export const historyUnavailable = (doc: Move): boolean => listUnavailable.has(doc.id);
/** Publish this snapshot's history problems only when the editor actually opens it. */
export function adoptSourceHistory(doc: Move) {
  const history = resolved.get(doc);
  if (!history) return;
  if (history.listUnavailable) listUnavailable.add(doc.id);
  else listUnavailable.delete(doc.id);
  if (history.failed.length) unread.set(doc.id, new Set(history.failed));
  else unread.delete(doc.id);
}
export function recordUnreadableRead(doc: Move, revision: number) {
  const set = unread.get(doc.id) ?? new Set<number>();
  set.add(revision);
  unread.set(doc.id, set);
}
export function resolvedUnreadableRead(doc: Move, revision: number) {
  const set = unread.get(doc.id);
  if (!set) return;
  set.delete(revision);
  if (!set.size) unread.delete(doc.id);
}
/** A successful history list clears an earlier failure and drops warnings for revisions no longer saved. */
export function historyListed(id: string, rows?: readonly Revision[]) {
  listUnavailable.delete(id);
  const set = unread.get(id);
  if (!set || !rows) return;
  const listed = new Set(rows.map((row) => row.revision));
  for (const revision of set) if (!listed.has(revision)) set.delete(revision);
  if (!set.size) unread.delete(id);
}
/** List a move's saved versions, clearing stale history warnings once storage responds. */
export async function listHistory(store: VersionStore, id: string): Promise<Revision[]> {
  const rows = await store.list(id);
  historyListed(id, rows);
  return rows;
}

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
    let listed = false;
    try {
      rows = await store.list(id);
      listed = true;
    } catch {
      // Broken or restricted local storage must not stop the editor opening bundled moves.
      // Saving reports its own failure and no history is claimed to exist.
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
        // A row that cannot be read must not block an older readable version or the bundle.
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
        const reasons = [
          listed ? '' : 'local history is unavailable',
          rows.some((r) => r.status === 'unreadable') ? 'unreadable history is preserved' : '',
          rows.some((r) => r.status === 'unsafe') ? 'unsafe timeline history is preserved' : '',
          failed.length ? failed.length + ' saved version(s) could not be read' : '',
        ]
          .filter(Boolean)
          .join('; ');
        if (reasons)
          throw Error('No readable version of ' + id + '; ' + reasons + '. Import a valid JSON file to recover.');
        throw e;
      }
      checked = readEditableMove(original);
      if (checked.ok) originals.set(id, checked.move);
    }
    if (!checked.ok) throw Error(checked.problems.join('\n'));
    if (checked.move.id !== id) throw Error('Wrong move returned for ' + id);
    const snapshot = structuredClone(checked.move);
    observed.set(snapshot, listed ? (rows[0]?.revision ?? null) : undefined);
    resolved.set(snapshot, { failed, listUnavailable: !listed });
    return snapshot;
  };
}
