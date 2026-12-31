import { matches } from '../../src/data/moveFile/schema';
import { moveLibrary, moveTree } from './treeSpec';
import type { SourceBundle } from './treeSourceEdit';

export type SavedSource = { id: string; revision: number; bundle: SourceBundle };

export function sourceBundle(value: unknown): SourceBundle | undefined {
  if (typeof value !== 'object' || value === null || !('tree' in value) || !('libraries' in value)) return;
  if (!matches(moveTree, value.tree) || !Array.isArray(value.libraries)) return;
  const libraries = [];
  for (const lib of value.libraries) {
    if (!matches(moveLibrary, lib)) return;
    libraries.push(lib);
  }
  return { tree: value.tree, libraries };
}

export class SourceConflict extends Error {
  constructor() {
    super('Another tab saved this source. Reopen its latest revision before saving; your edits are unchanged.');
  }
}

export function sourceVersions() {
  let connection: Promise<IDBDatabase> | undefined;
  function db() {
    return (connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('suplex-move-tree-sources', 1);
      req.onupgradeneeded = () =>
        req.result.createObjectStore('history', { autoIncrement: true }).createIndex('tree', 'tree.id');
      req.onsuccess = () => {
        const database = req.result;
        database.onversionchange = () => {
          database.close();
          connection = undefined;
        };
        database.onclose = () => (connection = undefined);
        resolve(database);
      };
      req.onerror = () => {
        connection = undefined;
        reject(req.error);
      };
    }));
  }
  function done(tx: IDBTransaction) {
    return new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? Error('Source transaction aborted'));
      tx.onerror = () => reject(tx.error ?? Error('Source transaction failed'));
    });
  }
  return {
    async save(bundle: SourceBundle, expected: number | null): Promise<number> {
      const tx = (await db()).transaction('history', 'readwrite');
      const table = tx.objectStore('history');
      const cursor = table.index('tree').openCursor(bundle.tree.id, 'prev');
      let stale = false;
      let added: IDBRequest<IDBValidKey> | undefined;
      cursor.onsuccess = () => {
        if ((cursor.result?.primaryKey ?? null) !== expected) {
          stale = true;
          tx.abort();
          return;
        }
        added = table.add(bundle);
      };
      try {
        await done(tx);
      } catch (error) {
        if (stale) throw new SourceConflict();
        throw error;
      }
      if (typeof added?.result !== 'number') throw Error('Missing source revision');
      return added.result;
    },
    async latest(id: string): Promise<SavedSource | undefined> {
      const tx = (await db()).transaction('history');
      const cursor = tx.objectStore('history').index('tree').openCursor(id, 'prev');
      let result: SavedSource | undefined;
      let unreadable = false;
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row) return;
        const bundle = sourceBundle(row.value);
        if (!bundle || typeof row.primaryKey !== 'number') {
          unreadable = true;
          return;
        }
        result = { id, bundle, revision: row.primaryKey };
      };
      await done(tx);
      if (unreadable) throw Error('Latest source revision unreadable; history preserved.');
      return result;
    },
    async ids(): Promise<string[]> {
      const tx = (await db()).transaction('history');
      const cursor = tx.objectStore('history').index('tree').openKeyCursor(null, 'nextunique');
      const ids: string[] = [];
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row) return;
        if (typeof row.key === 'string') ids.push(row.key);
        row.continue();
      };
      await done(tx);
      return ids;
    },
  };
}
