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
const currentHistory = new Map<string, SourceHistory>();
export const historyProblems = (id: string): SourceHistory =>
  currentHistory.get(id) ?? { failed: [], listUnavailable: false };

/** Only an adopted resolution may change the current move's recovery warnings. */
export function adoptSourceHistory(doc: Move) {
  const history = resolved.get(doc);
  if (history) currentHistory.set(doc.id, history);
}
export function historyListed(id: string, rows: readonly Revision[]) {
  const history = historyProblems(id);
  currentHistory.set(id, {
    listUnavailable: false,
    failed: history.failed.filter((n) => rows.some((r) => r.revision === n)),
  });
}
export function recordHistoryRead(id: string, revision: number, ok: boolean) {
  const history = historyProblems(id);
  const failed = history.failed.filter((n) => n !== revision);
  if (!ok) failed.push(revision);
  currentHistory.set(id, { ...history, failed });
}
/** The raw history head seen at the moment this exact source snapshot was resolved. */
export const sourceRevision = (doc: Move) => observed.get(doc);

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
      // A bundled move remains editable even when its local version history is temporarily unavailable.
    }
    const failed: number[] = [];
    // Editing can leave a draft breaking a rule. Reopen the newest navigable draft
    // even if it has no valid predecessor or bundled original.
    // Keep damaged entries in history; the editor warns when it reopens an older readable version.
    let checked: ReturnType<typeof readEditableMove> | undefined;
    for (const row of rows) {
      if (unavailableRevision(row)) continue;
      try {
        checked = readEditableMove(await store.read(id, row.revision));
        if (checked.ok && checked.move.id === id) break;
      } catch {
        // Do not remove a transiently unreadable row.
      }
      checked = undefined;
      failed.push(row.revision);
    }
    if (!checked?.ok) {
      let original: unknown;
      try {
        original = originals.get(id) ?? (await bundle(id));
      } catch (e) {
        if (!listed || failed.length || rows.some(unavailableRevision)) {
          const reasons = [
            !listed ? 'local history unavailable' : '',
            failed.length ? 'unreadable history is preserved' : '',
            rows.some((r) => r.status === 'unreadable') ? 'unreadable history is preserved' : '',
            rows.some((r) => r.status === 'unsafe') ? 'unsafe timeline history is preserved' : '',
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
    observed.set(snapshot, listed ? (rows[0]?.revision ?? null) : undefined);
    resolved.set(snapshot, { failed, listUnavailable: !listed });
    return snapshot;
  };
}
