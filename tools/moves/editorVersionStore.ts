import { historySafe } from './editorDraftRead';
import { matches } from '../../src/data/moveFile/schema';
import { move, type Move } from '../../src/data/moveFile/move';

/** Host implementations must append immutable snapshots, never overwrite the last Ready version.
 * Numeric revision numbers are opaque, strictly increasing within each move's history. */
export interface Revision {
  revision: number;
  time: number;
  status: Move['status'] | 'unreadable' | 'unsafe';
}
export interface VersionStore {
  /** Atomically compare the newest raw revision (including damaged rows), then append and return the new revision. */
  save(before: Move, after: Move, expected: number | null): Promise<number>;
  ids(): Promise<string[]>;
  /** Newest raw revision first, including unsafe and unreadable rows. */
  list(id: string): Promise<Revision[]>;
  read(id: string, revision: number): Promise<Move>;
}

export class StaleVersionError extends Error {
  constructor() {
    super('Another tab changed this move. Reopen it to use the latest saved version.');
  }
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('Save aborted'));
    tx.onerror = () => reject(tx.error ?? new Error('Version store failed'));
  });
}

function item(value: unknown) {
  if (
    !value ||
    typeof value !== 'object' ||
    !('doc' in value) ||
    !matches(move, value.doc) ||
    !('time' in value) ||
    typeof value.time !== 'number' ||
    !Number.isFinite(value.time)
  )
    throw new Error('Unreadable saved version');
  return { doc: value.doc, time: value.time };
}

export function localVersions(): VersionStore {
  let connection: Promise<IDBDatabase> | undefined;
  function db() {
    return (connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('suplex-move-editor-versions', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('versions', { autoIncrement: true }).createIndex('move', 'doc.id');
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onclose = () => {
          connection = undefined;
        };
        db.onversionchange = () => {
          db.close();
          connection = undefined;
        };
        resolve(db);
      };
      request.onerror = () => {
        connection = undefined;
        reject(request.error);
      };
    }));
  }
  return {
    async save(before, after, expected) {
      const tx = (await db()).transaction('versions', 'readwrite'),
        table = tx.objectStore('versions');
      const latest = table.index('move').openCursor(after.id, 'prev');
      let compared = false,
        stale = false,
        added: IDBRequest<IDBValidKey> | undefined;
      latest.onsuccess = () => {
        // Even first edits or explicit imports of a different baseline remain recoverable.
        try {
          if (!compared) {
            compared = true;
            if ((latest.result?.primaryKey ?? null) !== expected) {
              stale = true;
              tx.abort();
              return;
            }
          }
          let prior: Move | undefined;
          if (latest.result) {
            try {
              prior = item(latest.result.value).doc;
            } catch {
              // The damaged row remains untouched. Only skip it for baseline comparison.
              latest.result.continue();
              return;
            }
          }
          if (
            before.id === after.id &&
            JSON.stringify(before) !== JSON.stringify(after) &&
            JSON.stringify(before) !== JSON.stringify(prior)
          )
            table.add({ time: Date.now(), doc: before });
          added = table.add({ time: Date.now(), doc: after });
        } catch {
          tx.abort();
        }
      };
      try {
        await done(tx);
      } catch (e) {
        if (stale) throw new StaleVersionError();
        throw e;
      }
      if (typeof added?.result !== 'number') throw Error('Missing saved revision');
      return added.result;
    },
    async ids() {
      const tx = (await db()).transaction('versions');
      const cursor = tx.objectStore('versions').index('move').openKeyCursor(null, 'nextunique');
      const ids: string[] = [];
      cursor.onsuccess = () => {
        const c = cursor.result;
        if (!c) return;
        if (typeof c.key === 'string') ids.push(c.key);
        c.continue();
      };
      await done(tx);
      return ids;
    },
    async list(id) {
      const tx = (await db()).transaction('versions');
      const cursor = tx.objectStore('versions').index('move').openCursor(id, 'prev');
      const rows: Revision[] = [];
      cursor.onsuccess = () => {
        const c = cursor.result;
        if (!c) return;
        try {
          if (typeof c.primaryKey !== 'number') throw new Error('Invalid revision');
          try {
            const record = item(c.value);
            rows.push({
              revision: c.primaryKey,
              time: record.time,
              status: historySafe(record.doc) ? record.doc.status : 'unsafe',
            });
          } catch {
            rows.push({ revision: c.primaryKey, time: NaN, status: 'unreadable' });
          }
          c.continue();
        } catch {
          tx.abort();
        }
      };
      await done(tx);
      return rows;
    },
    async read(id, revision) {
      const tx = (await db()).transaction('versions'),
        req = tx.objectStore('versions').get(revision);
      await done(tx);
      const saved = item(req.result);
      if (saved.doc.id !== id) throw new Error('Version belongs to another move');
      return saved.doc;
    },
  };
}
