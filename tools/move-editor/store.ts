/**
 * Where the editor keeps saves. It is the same page in three places: on claude.ai it uses the page's
 * database, served by scripts/editor.mjs it writes the game's files, and on any other host it keeps them in
 * the browser.
 */
import type { Loop, MoveKey, MoveRules } from '../../src/data/moves/format';

/** A saved move. With only a date, the move is back to its original. */
export interface Entry {
  keys?: MoveKey[];
  rules?: Partial<MoveRules>;
  note?: string;
  savedAt?: string;
}
export interface CutEntry {
  loops: Loop[];
  savedAt?: string;
}
export interface Saves {
  moves: Record<string, Entry>;
  cuts: Record<string, CutEntry>;
}
export interface Store {
  /** Said to the person, so they know where Save goes. */
  where: string;
  load(): Promise<Saves>;
  saveMove(id: string, name: string, entry: Entry): Promise<void>;
  saveCut(pose: string, cut: CutEntry): Promise<void>;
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

function claudeStore(db: Db): Store {
  return {
    where: 'Saves go to this claude.ai page.',
    async load() {
      const saves: Saves = { moves: {}, cuts: {} };
      for (const d of (await db.collection('moves').get()).docs) saves.moves[d.id] = d.data() as Entry;
      for (const d of (await db.collection('cuts').get()).docs) {
        const v = d.data() as { loops?: unknown; savedAt?: string };
        // the database takes no lists inside lists, so loops travel as text
        if (typeof v.loops === 'string') saves.cuts[d.id] = { loops: JSON.parse(v.loops) as Loop[], savedAt: v.savedAt };
      }
      return saves;
    },
    saveMove: (id, name, entry) => db.doc(`moves/${id}`).set({ id, name, ...entry }),
    saveCut: (pose, cut) => db.doc(`cuts/${pose}`).set({ pose, loops: JSON.stringify(cut.loops), savedAt: cut.savedAt }),
  };
}

async function put(url: string, body: object): Promise<void> {
  const r = await fetch(url, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(await r.text());
}

const fileStore: Store = {
  where: "Saves go into the game's files.",
  async load() {
    const got = (await (await fetch('api/saves')).json()) as { moves: Record<string, Entry>; cuts: Record<string, Loop[]>; cutTimes: Record<string, string> };
    const cuts: Saves['cuts'] = {};
    for (const pose of new Set([...Object.keys(got.cuts), ...Object.keys(got.cutTimes)])) {
      cuts[pose] = { loops: got.cuts[pose] ?? [], savedAt: got.cutTimes[pose] };
    }
    return { moves: got.moves, cuts };
  },
  saveMove: (id, _name, entry) => put(`api/moves/${id}`, entry),
  saveCut: (pose, cut) => put(`api/cuts/${pose}`, cut),
};

const KEPT = 'suplex_editor_saves';
const kept = (): Saves => JSON.parse(localStorage.getItem(KEPT) ?? '{"moves":{},"cuts":{}}') as Saves;
const keep = (change: (s: Saves) => void) => {
  const s = kept();
  change(s);
  localStorage.setItem(KEPT, JSON.stringify(s));
};
const browserStore: Store = {
  where: 'Saves stay in this browser. Download them from Notes to put them in the game.',
  load: async () => kept(),
  saveMove: async (id, _name, entry) => keep((s) => (s.moves[id] = entry)),
  saveCut: async (pose, cut) => keep((s) => (s.cuts[pose] = cut)),
};

export async function openStore(): Promise<Store> {
  if (window.claude) {
    const db = (await Promise.race([window.claude.use('db'), new Promise((r) => setTimeout(() => r(null), 12000))])) as Db | null;
    return db ? claudeStore(db) : browserStore;
  }
  const local = await fetch('api/saves').then((r) => r.ok && r.headers.get('content-type') === 'application/json', () => false);
  return local ? fileStore : browserStore;
}
