import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { editorMoveSource, sourceRevision } from '../tools/moves/editorMoveSource';
import type { VersionStore, Revision } from '../tools/moves/editorVersionStore';
import type { Move } from '../src/data/moveFile/move';

test('bundle cache never shadows a saved edit, new move or later revision', async () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const example = read.move;
  let requests = 0;
  const saved = new Map<string, { revision: Revision; move: Move }>();
  const store: VersionStore = {
    async save(_, m, expected) {
      expect(saved.get(m.id)?.revision.revision ?? null).toBe(expected);
      saved.set(m.id, {
        move: structuredClone(m),
        revision: { status: m.status, time: 0, revision: (saved.get(m.id)?.revision.revision ?? 0) + 1 },
      });
      return saved.get(m.id)!.revision.revision;
    },
    async ids() {
      return [...saved.keys()];
    },
    async list(id) {
      const found = saved.get(id);
      return found ? [found.revision] : [];
    },
    async read(id, rev) {
      const hit = saved.get(id);
      if (!hit || hit.revision.revision !== rev) throw Error('Missing revision');
      return hit.move;
    },
  };
  const source = () =>
    editorMoveSource(store, async (id) => {
      requests++;
      if (id !== example.id) throw Error('No bundled move by that ID');
      return example;
    });
  const resolve = source();
  const initial = await resolve(example.id);
  expect(initial.name).toBe(example.name);
  expect(sourceRevision(initial)).toBeNull();
  const edit = { ...example, name: 'My changed bundled move' };
  await store.save(example, edit, null);
  const savedEdit = await resolve(example.id);
  expect(savedEdit.name).toBe(edit.name);
  expect(sourceRevision(savedEdit)).toBe(1);
  expect(sourceRevision(initial)).toBeNull();
  const local = { ...example, id: 'new_local_move', name: 'New local move' };
  await store.save(local, local, null);
  const reloaded = source();
  expect((await reloaded(local.id)).id).toBe(local.id);
  await store.save(local, { ...local, name: 'Later revision' }, 1);
  expect((await reloaded(local.id)).name).toBe('Later revision');
  expect(requests).toBe(1);
});

test('a latest draft that breaks a rule opens from the newest sound version instead of locking the move', async () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const sound = { ...read.move, name: 'Sound edit' };
  const broken = { ...read.move, name: 'Broken edit', results: [], status: 'ready' as const };
  const docs = [sound, broken];
  const store: VersionStore = {
    async save() {
      throw Error('Unexpected save');
    },
    async ids() {
      return [sound.id];
    },
    async list() {
      return [2, 1].map((revision) => ({ revision, time: 0, status: 'draft' }));
    },
    async read(_, revision) {
      return docs[revision - 1];
    },
  };
  const open = editorMoveSource(store, async () => read.move);
  expect((await open(sound.id)).name).toBe('Sound edit');
});

test('a missing bundle with no local history reports the bundle failure; a wrong-ID bundle is refused', async () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const example = read.move;
  const empty: VersionStore = {
    async save() {
      throw Error('Unexpected save');
    },
    async ids() {
      return [];
    },
    async list() {
      return [];
    },
    async read() {
      throw Error('No local revision expected');
    },
  };
  const missing = editorMoveSource(empty, async () => {
    throw Error('Move unavailable: ' + example.id);
  });
  await expect(missing(example.id)).rejects.toThrow(/Move unavailable/);
  const wrong = editorMoveSource(empty, async () => ({ ...example, id: 'other_move' }));
  await expect(wrong(example.id)).rejects.toThrow(/Wrong move returned/);
});

test('unreadable revisions are preserved but never used instead of a readable version', async () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const saved = { ...read.move, name: 'Recovered prior version' };
  const rows: Revision[] = [
    { revision: 3, time: NaN, status: 'unreadable' },
    { revision: 2, time: 1, status: 'draft' },
  ];
  const store: VersionStore = {
    async save() {
      throw Error('Unexpected save');
    },
    async ids() {
      return [saved.id];
    },
    async list() {
      return rows;
    },
    async read(_, rev) {
      if (rev !== 2) throw Error('Unreadable revision must not be read');
      return saved;
    },
  };
  const open = editorMoveSource(store, async () => {
    throw Error('No bundle');
  });
  const recovered = await open(saved.id);
  expect(recovered.name).toBe(saved.name);
  expect(sourceRevision(recovered)).toBe(3);
  rows.pop();
  await expect(open(saved.id)).rejects.toThrow(/unreadable history is preserved/);
  expect(rows).toHaveLength(1);
});

test('unavailable local history still opens the bundled move, and a failed row falls back to an older one', async () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const example = read.move;
  const broken: VersionStore = {
    async save() {
      throw Error('storage unavailable');
    },
    async ids() {
      throw Error('storage unavailable');
    },
    async list() {
      throw Error('storage unavailable');
    },
    async read() {
      throw Error('storage unavailable');
    },
  };
  const bundled = editorMoveSource(broken, async () => example);
  const opened = await bundled(example.id);
  expect(opened.id).toBe(example.id);
  expect(sourceRevision(opened)).toBeNull();

  const older = { ...example, name: 'Older readable' };
  const rows: Revision[] = [2, 1].map((revision) => ({ revision, time: revision, status: 'draft' }));
  const partlyBroken: VersionStore = {
    async save() {
      throw Error('Unexpected save');
    },
    async ids() {
      return [example.id];
    },
    async list() {
      return rows;
    },
    async read(_, revision) {
      if (revision === 2) throw Error('Damaged row');
      return older;
    },
  };
  const fallback = editorMoveSource(partlyBroken, async () => example);
  expect((await fallback(example.id)).name).toBe('Older readable');
  expect(sourceRevision(await fallback(example.id))).toBe(2);
});
