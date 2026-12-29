import { readMove } from '../../src/data/moveFile/check';
import type { Move } from '../../src/data/moveFile/move';

const ids = new Set<string>();
export function registerBundled(id: string) {
  ids.add(id);
}

async function latestBundle(id: string): Promise<unknown> {
  const r = await fetch('/moves/' + encodeURIComponent(id) + '.json', { cache: 'no-store' });
  if (!r.ok) throw Error('Could not check the bundled version');
  return r.json();
}

/** Equal property values, independent of JSON object member order. Array order is meaningful. */
function ordered(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(ordered);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => [k, ordered(v)])
  );
}
export async function differentBundled(saved: Move, read = latestBundle): Promise<Move | undefined> {
  if (!ids.has(saved.id)) return;
  const checked = readMove(await read(saved.id));
  if (!checked.ok) throw Error(checked.problems.join('\n'));
  if (checked.move.id !== saved.id) throw Error('Bundled file has a different ID');
  return JSON.stringify(ordered(saved)) === JSON.stringify(ordered(checked.move)) ? undefined : checked.move;
}
