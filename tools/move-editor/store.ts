/**
 * Where the editor keeps saves. It is the same page in three places: on claude.ai it uses the page's
 * database, served by scripts/editor.mjs it writes the game's files, and on any other host it keeps them in
 * the browser.
 */
import type { MoveKey, MoveRules } from '../../src/data/moves/format';

/** A saved move. With only a date, the move is back to its original. */
export interface Entry {
  keys?: MoveKey[];
  rules?: Partial<MoveRules>;
  note?: string;
  savedAt?: string;
}
export interface Saves {
  moves: Record<string, Entry>;
}
export interface Store {
  /** Said to the person, so they know where Save goes. */
  where: string;
  load(): Promise<Saves>;
  saveMove(id: string, name: string, entry: Entry): Promise<void>;
}

/** Of the copy built into the page and the one in the store, the later. Undated ones give way to the store. */
export const newest = <T extends { savedAt?: string }>(built: T, stored: T): T =>
  (built.savedAt ?? '') > (stored.savedAt ?? '') ? built : stored;

interface Snap { id: string; data(): Record<string, unknown> }
interface Db {
  doc(path: string): { set(v: object): Promise<void> };
  collection(path: string): { get(): Promise<{ docs: Snap[] }> };
}
declare global {
  interface Window { claude?: { use(name: string): Promise<unknown> } }
}

/** The claude.ai database takes no lists inside lists, so keys with loops in them travel as text. */
export const pack = ({ keys, ...rest }: Entry): Record<string, unknown> => ({ ...rest, ...(keys && { keysText: JSON.stringify(keys) }) });

export function unpack(data: Record<string, unknown>): Entry {
  const { keysText, ...rest } = data as Entry & { keysText?: string };
  return keysText ? { ...rest, keys: JSON.parse(keysText) as MoveKey[] } : rest;
}

function claudeStore(db: Db): Store {
  return {
    where: 'Saves go to this claude.ai page.',
    async load() {
      const saves: Saves = { moves: {} };
      for (const d of (await db.collection('moves').get()).docs) saves.moves[d.id] = unpack(d.data());
      return saves;
    },
    saveMove: (id, name, entry) => db.doc(`moves/${id}`).set({ id, name, ...pack(entry) }),
  };
}

async function put(url: string, body: object): Promise<void> {
  const r = await fetch(url, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(await r.text());
}

const fileStore: Store = {
  where: "Saves go into the game's files.",
  load: async () => (await (await fetch('api/saves')).json()) as Saves,
  saveMove: (id, _name, entry) => put(`api/moves/${id}`, entry),
};

const KEPT = 'suplex_editor_saves';
const kept = (): Saves => JSON.parse(localStorage.getItem(KEPT) ?? '{"moves":{}}') as Saves;
const keep = (change: (s: Saves) => void) => {
  const s = kept();
  change(s);
  localStorage.setItem(KEPT, JSON.stringify(s));
};
const browserStore: Store = {
  where: 'Saves stay in this browser. Download them from Notes to put them in the game.',
  load: async () => kept(),
  saveMove: async (id, _name, entry) => keep((s) => (s.moves[id] = entry)),
};

export async function openStore(): Promise<Store> {
  if (window.claude) {
    const db = (await Promise.race([window.claude.use('db'), new Promise((r) => setTimeout(() => r(null), 12000))])) as Db | null;
    return db ? claudeStore(db) : browserStore;
  }
  const local = await fetch('api/saves').then((r) => r.ok && r.headers.get('content-type') === 'application/json', () => false);
  return local ? fileStore : browserStore;
}
