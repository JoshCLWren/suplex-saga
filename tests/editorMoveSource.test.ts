import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { editorMoveSource, sourceRevision, unreadableReads } from '../tools/moves/editorMoveSource';
import { unavailableNotice, withHistoryNotice } from '../tools/moves/editorHistoryNotice';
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

test('unavailable local history still opens the bundled move and reports unreadable rows', async () => {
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
  expect(unreadableReads(opened)).toEqual([]);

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
  const recovered = await fallback(example.id);
  expect(recovered.name).toBe('Older readable');
  expect(sourceRevision(recovered)).toBe(2);
  expect(unreadableReads(recovered)).toEqual([2]);
});

test('unreadable local history is distinguished from verified empty history', async () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const example = read.move;
  const missing = async () => {
    throw Error('Move unavailable: ' + example.id);
  };
  const rows: Revision[] = [2, 1].map((revision) => ({ revision, time: revision, status: 'draft' }));
  const allThrowing: VersionStore = {
    async save() {
      throw Error('Unexpected save');
    },
    async ids() {
      return [example.id];
    },
    async list() {
      return rows;
    },
    async read() {
      throw Error('Damaged row');
    },
  };
  await expect(editorMoveSource(allThrowing, missing)(example.id)).rejects.toThrow(
    /2 saved version\(s\) could not be read/
  );
  const listThrowing: VersionStore = {
    async save() {
      throw Error('Unexpected save');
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
  await expect(editorMoveSource(listThrowing, missing)(example.id)).rejects.toThrow(/local history is unavailable/);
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
  await expect(editorMoveSource(empty, missing)(example.id)).rejects.toThrow(/^Move unavailable:/);
});

test('the history notice names preserved and unreadable saved versions', () => {
  const rows: Revision[] = [
    { revision: 4, time: 0, status: 'unreadable' },
    { revision: 3, time: 0, status: 'unsafe' },
    { revision: 2, time: 0, status: 'draft' },
  ];
  expect(unavailableNotice(rows, [2, 2, 5])).toBe(
    '; 1 unreadable saved version(s) preserved.; 1 unsafe saved version(s) preserved.; 2 saved version(s) could not be read (#5, #2).'
  );
});

test('a synchronous unreadable notice is replaced, not repeated, by the same history refresh', () => {
  const sync = unavailableNotice(undefined, [2]);
  const rows: Revision[] = [{ revision: 2, time: 1, status: 'draft' }];
  const final = unavailableNotice(rows, [2]);
  expect(final).toBe(sync);
  // The source painted this warning before the async list/read. The later refresh must
  // show the final notice once, without dropping an unrelated save failure message.
  expect(withHistoryNotice(sync, sync, final)).toBe('Showing available file' + final);
  expect(withHistoryNotice('Not saved: denied', sync, final)).toBe('Not saved: denied' + final);
});

test('an unreadable saved revision stays reported after an edit derives a new snapshot', async () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const example = read.move;
  const older = { ...example, name: 'Readable prior version' };
  const rows: Revision[] = [2, 1].map((revision) => ({ revision, time: revision, status: 'draft' }));
  let revisionTwoReadable = false;
  const store: VersionStore = {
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
      if (revision === 2 && !revisionTwoReadable) throw Error('Damaged row');
      return older;
    },
  };
  const open = editorMoveSource(store, async () => example);
  const opened = await open(example.id);
  expect(unreadableReads(opened)).toEqual([2]);
  // Editing derives a fresh snapshot for the same move; the failed read must not silently disappear.
  const edited = { ...opened, name: 'Edited while #2 is unreadable' };
  expect(unreadableReads(edited)).toEqual([2]);
  expect(unavailableNotice(rows, unreadableReads(edited))).toContain('#2');
  // A fresh source resolution that reads #2 successfully supersedes the earlier failure.
  revisionTwoReadable = true;
  const fresh = await open(example.id);
  expect(unreadableReads(fresh)).toEqual([]);
});
