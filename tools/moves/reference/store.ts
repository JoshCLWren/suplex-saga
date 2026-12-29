import { readMove } from '../../../src/data/moveFile/check';
import type { Move } from '../../../src/data/moveFile/move';
import { readEditableMove } from '../editorDraftRead';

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
  const start = readEditableMove(x.start);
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
      const r = indexedDB.open('suplex-editor-clip-refs', 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('clips');
        r.result.createObjectStore('requests');
      };
      r.onerror = () => reject(r.error);
      r.onsuccess = () => resolve(r.result);
    }));
  }
  private async read(table: string, id: string): Promise<unknown> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const req = db.transaction(table).objectStore(table).get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  private async write(table: string, id: string, data: unknown): Promise<void> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(table, 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('Clip was not saved.'));
      tx.objectStore(table).put(data, id);
    });
  }
  async get(moveId: string) {
    const x = await this.read('clips', moveId);
    return attachment(x) ? x : null;
  }
  async put(c: Attachment) {
    await this.write('clips', c.moveId, c);
  }
  async pending(id: string) {
    return requestOf(await this.read('requests', id));
  }
  async request(move: Move, clip: Attachment) {
    if (move.id !== clip.moveId) throw new Error('The clip belongs to a different move.');
    // Reference work is how an editable draft gets corrected. Do not accept structurally unsafe input.
    const start = readEditableMove(move);
    if (!start.ok) throw new Error(start.problems.join('\n'));
    const r: DraftRequest = {
      version: 1,
      moveId: move.id,
      clipId: clip.clipId,
      requestId: crypto.randomUUID(),
      requestedAt: new Date().toISOString(),
      start: structuredClone(start.move),
    };
    await this.write('requests', move.id, r);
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
