import { readMove } from '../../src/data/moveFile/check';
import type { Move } from '../../src/data/moveFile/move';
import type { VersionStore } from './editorVersionStore';

/** Resolve a move again on each selection. A saved override, including a newly created ID, outranks bundled content. */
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
    const rows = await store.list(id);
    // Editing can leave a draft breaking a rule. Open from the newest sound revision; the version panel
    // then puts the latest draft back on screen, problems and all, so no edit is locked away.
    // Keep damaged entries in history; the editor warns when it reopens an older readable version.
    let checked: ReturnType<typeof readMove> | undefined;
    for (const row of rows) {
      if (row.status === 'unreadable') continue;
      checked = readMove(await store.read(id, row.revision));
      if (checked.ok) break;
    }
    if (!checked?.ok) {
      let original: unknown;
      try {
        original = originals.get(id) ?? (await bundle(id));
      } catch (e) {
        if (rows.some((row) => row.status === 'unreadable'))
          throw Error(
            'No readable version of ' + id + '; unreadable history is preserved. Import a valid JSON file to recover.'
          );
        throw e;
      }
      checked = readMove(original);
      if (checked.ok) originals.set(id, checked.move);
    }
    if (!checked.ok) throw Error(checked.problems.join('\n'));
    if (checked.move.id !== id) throw Error('Wrong move returned for ' + id);
    return structuredClone(checked.move);
  };
}
