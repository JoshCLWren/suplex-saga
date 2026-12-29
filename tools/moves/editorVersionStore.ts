import { matches } from '../../src/data/moveFile/schema';
import { move, type Move } from '../../src/data/moveFile/move';

/** Host implementations must append immutable snapshots, never overwrite the last Ready version.
 * Numeric revision numbers are opaque, strictly increasing within each move's history. */
export interface Revision {
  revision: number;
  time: number;
  status: Move['status'] | 'unreadable';
}
export interface VersionStore {
  save(before: Move, after: Move): Promise<void>;
  ids(): Promise<string[]>;
  list(id: string): Promise<Revision[]>;
  read(id: string, revision: number): Promise<Move>;
}

/** Keeps the newest revisions for a move so repeated edits cannot fill browser storage. */
export const VERSION_LIMIT = 40;

/** Newest-first rows: the oldest revisions to discard, keeping the newest limit and the newest Ready. */
export function revisionsToPrune(rows: readonly Revision[], limit = VERSION_LIMIT): number[] {
  const newestReady = rows.find((row) => row.status === 'ready')?.revision;
  const keep = new Set<number>();
  const drop: number[] = [];
  for (const row of rows) {
    if (row.status === 'unreadable') continue;
    if (keep.size < limit || row.revision === newestReady) keep.add(row.revision);
    else drop.push(row.revision);
  }
  return drop;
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
  async function prune(id: string) {
    const tx = (await db()).transaction('versions', 'readwrite'),
      table = tx.objectStore('versions');
    const rows: Revision[] = [];
    const cursor = table.index('move').openCursor(id, 'prev');
    cursor.onsuccess = () => {
      const row = cursor.result;
      if (!row) {
        for (const revision of revisionsToPrune(rows)) table.delete(revision);
        return;
      }
      if (typeof row.primaryKey === 'number') {
        try {
          const record = item(row.value);
          rows.push({ revision: row.primaryKey, time: record.time, status: record.doc.status });
        } catch {
          rows.push({ revision: row.primaryKey, time: NaN, status: 'unreadable' });
        }
      }
      row.continue();
    };
    await done(tx);
  }
  return {
    async save(before, after) {
      const tx = (await db()).transaction('versions', 'readwrite'),
        table = tx.objectStore('versions');
      const latest = table.index('move').openCursor(after.id, 'prev');
      latest.onsuccess = () => {
        // Even first edits or explicit imports of a different baseline remain recoverable.
        try {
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
          table.add({ time: Date.now(), doc: after });
        } catch {
          tx.abort();
        }
      };
      await done(tx);
      try {
        await prune(after.id);
      } catch {
        // The edit is already saved; trimming old snapshots can wait for the next save.
      }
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
            rows.push({ revision: c.primaryKey, time: record.time, status: record.doc.status });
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
