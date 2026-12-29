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
    const latest = (await store.list(id))[0];
    // A damaged or unavailable saved revision is not permission to silently substitute an old bundled pose.
    const value = latest ? await store.read(id, latest.revision) : (originals.get(id) ?? (await bundle(id)));
    const checked = readMove(value);
    if (!checked.ok) throw Error(checked.problems.join('\n'));
    if (checked.move.id !== id) throw Error('Wrong move returned for ' + id);
    if (!latest) originals.set(id, checked.move);
    return structuredClone(checked.move);
  };
}
