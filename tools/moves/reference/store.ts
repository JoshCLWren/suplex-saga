import { readMove } from '../../../src/data/moveFile/check';
import type { Move } from '../../../src/data/moveFile/move';

export const CLIP_LIMIT = 24 * 1024 * 1024;
export function clipType(name: string, type: string): string {
  const known: Record<string, string> = {
    gif: 'image/gif',
    mp4: 'video/mp4',
    m4v: 'video/mp4',
    mov: 'video/quicktime',
    webm: 'video/webm',
  };
  const ext = name.toLowerCase().split('.').at(-1) ?? '';
  if (Object.values(known).includes(type)) return type;
  if (known[ext]) return known[ext];
  throw new Error('Choose a GIF, MP4, MOV or WebM.');
}
export interface Attachment {
  moveId: string;
  clipId: string;
  name: string;
  mime: string;
  bytes: Blob;
  attachedAt: string;
}
export interface DraftRequest {
  version: 1;
  requestId: string;
  moveId: string;
  clipId: string;
  requestedAt: string;
  start: Move;
}
export interface ClipStore {
  get(moveId: string): Promise<Attachment | null>;
  put(clip: Attachment): Promise<void>;
  request(move: Move, clip: Attachment): Promise<DraftRequest>;
  pending(moveId: string): Promise<DraftRequest | null>;
  requestById(requestId: string): Promise<DraftRequest | null>;
  clip(moveId: string, clipId: string): Promise<Attachment | null>;
}
function isMap(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null;
}
function attachment(x: unknown): x is Attachment {
  return (
    isMap(x) &&
    typeof x.moveId === 'string' &&
    typeof x.clipId === 'string' &&
    typeof x.name === 'string' &&
    typeof x.mime === 'string' &&
    x.bytes instanceof Blob &&
    typeof x.attachedAt === 'string'
  );
}
function requestOf(x: unknown): DraftRequest | null {
  if (
    !isMap(x) ||
    x.version !== 1 ||
    typeof x.moveId !== 'string' ||
    typeof x.clipId !== 'string' ||
    typeof x.requestId !== 'string' ||
    typeof x.requestedAt !== 'string'
  )
    return null;
  const start = readMove(x.start);
  if (!start.ok || start.move.id !== x.moveId) return null;
  return {
    version: 1,
    moveId: x.moveId,
    clipId: x.clipId,
    requestId: x.requestId,
    requestedAt: x.requestedAt,
    start: start.move,
  };
}
export class BrowserClipStore implements ClipStore {
  private db?: Promise<IDBDatabase>;
  private open(): Promise<IDBDatabase> {
    return (this.db ??= new Promise((resolve, reject) => {
      const r = indexedDB.open('suplex-editor-clip-refs', 2);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('clip-records'))
          db.createObjectStore('clip-records', { keyPath: 'clipId' }).createIndex('move', 'moveId');
        if (!db.objectStoreNames.contains('request-records'))
          db.createObjectStore('request-records', { keyPath: 'requestId' }).createIndex('move', 'moveId');
      };
      r.onerror = () => reject(r.error);
      r.onsuccess = () => resolve(r.result);
    }));
  }
  private async all<T>(store: string, index: string, moveId: string): Promise<T[]> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const req = db.transaction(store).objectStore(store).index(index).getAll(moveId);
      req.onsuccess = () => resolve((req.result ?? []) as T[]);
      req.onerror = () => reject(req.error);
    });
  }
  private async keyed<T>(store: string, key: string): Promise<T | null> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const req = db.transaction(store).objectStore(store).get(key);
      req.onsuccess = () => resolve((req.result ?? null) as T | null);
      req.onerror = () => reject(req.error);
    });
  }
  private async legacy<T>(store: string, id: string): Promise<T | null> {
    const db = await this.open();
    if (!db.objectStoreNames.contains(store)) return null;
    return new Promise((resolve, reject) => {
      const req = db.transaction(store).objectStore(store).get(id);
      req.onsuccess = () => resolve((req.result ?? null) as T | null);
      req.onerror = () => reject(req.error);
    });
  }
  private async newest<T extends { moveId: string }>(
    store: string,
    index: string,
    moveId: string,
    at: (row: T) => string
  ): Promise<T | null> {
    const rows = (await this.all<T>(store, index, moveId)).filter((row) => row.moveId === moveId);
    rows.sort((a, b) => at(b).localeCompare(at(a)));
    return rows[0] ?? null;
  }
  private async write(store: string, value: unknown): Promise<void> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('Clip was not saved.'));
      tx.objectStore(store).put(value);
    });
  }
  async get(moveId: string) {
    const found = await this.newest<Attachment>('clip-records', 'move', moveId, (c) => c.attachedAt);
    if (found && attachment(found)) return found;
    const old = await this.legacy('clips', moveId);
    return attachment(old) ? old : null;
  }
  async put(c: Attachment) {
    await this.write('clip-records', c);
  }
  async pending(moveId: string) {
    const found = await this.newest<DraftRequest>('request-records', 'move', moveId, (r) => r.requestedAt);
    if (found) return requestOf(found);
    return requestOf(await this.legacy('requests', moveId));
  }
  async requestById(requestId: string) {
    return requestOf(await this.keyed('request-records', requestId));
  }
  async clip(moveId: string, clipId: string) {
    const found = await this.keyed<Attachment>('clip-records', clipId);
    return attachment(found) && found.moveId === moveId ? found : null;
  }
  async request(move: Move, clip: Attachment) {
    if (move.id !== clip.moveId) throw new Error('The clip belongs to a different move.');
    const r: DraftRequest = {
      version: 1,
      moveId: move.id,
      clipId: clip.clipId,
      requestId: crypto.randomUUID(),
      requestedAt: new Date().toISOString(),
      start: structuredClone(move),
    };
    await this.write('request-records', r);
    return r;
  }
}
export async function packet(r: DraftRequest, c: Attachment) {
  if (r.clipId !== c.clipId || r.moveId !== c.moveId) throw new Error('Reference changed. Make a new request.');
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () =>
      typeof reader.result === 'string' ? resolve(reader.result.split(',')[1]) : reject(new Error('Unreadable clip.'));
    reader.readAsDataURL(c.bytes);
  });
  return { kind: 'suplex-clip-request', request: r, clip: { name: c.name, mime: c.mime, base64: data } };
}
export function returnedDraft(x: unknown, r: DraftRequest, c: Attachment): Move {
  if (
    !isMap(x) ||
    x.kind !== 'suplex-clip-result' ||
    x.requestId !== r.requestId ||
    x.clipId !== c.clipId ||
    r.clipId !== c.clipId
  )
    throw new Error('This returned draft does not match the active request and clip.');
  const result = readMove(x.move);
  if (!result.ok) throw new Error(result.problems.join('\n'));
  if (result.move.id !== r.moveId || result.move.status !== 'draft')
    throw new Error('Expected a draft for the requested move.');
  return result.move;
}
