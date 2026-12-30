import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import {
  adoptSourceHistory,
  editorMoveSource,
  historyListed,
  historyUnavailable,
  listHistory,
  recordUnreadableRead,
  resolvedUnreadableRead,
  sourceRevision,
  unreadableReads,
} from '../tools/moves/editorMoveSource';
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

test('a failed local history listing still opens the bundled move', async () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const example = read.move;
  const broken: VersionStore = {
    async save() {
      throw Error('Unexpected save');
    },
    async ids() {
      throw Error('IndexedDB read failed');
    },
    async list() {
      throw Error('IndexedDB read failed');
    },
    async read() {
      throw Error('IndexedDB read failed');
    },
  };
  const opened = await editorMoveSource(broken, async () => example)(example.id);
  adoptSourceHistory(opened);
  expect(opened).toEqual(example);
  expect(sourceRevision(opened)).toBeUndefined();
  expect(historyUnavailable(opened)).toBe(true);
  expect(unreadableReads(opened)).toEqual([]);
});

test('a failed read of the newest row falls back to the older readable revision', async () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const example = read.move;
  const older = { ...example, name: 'Older readable' };
  const rows: Revision[] = [2, 1].map((revision) => ({ revision, time: revision, status: 'draft' }));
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
      if (revision === 2) throw Error('IndexedDB read failed');
      return older;
    },
  };
  const opened = await editorMoveSource(store, async () => example)(example.id);
  adoptSourceHistory(opened);
  expect(opened.name).toBe('Older readable');
  expect(sourceRevision(opened)).toBe(2);
  expect(unreadableReads(opened)).toEqual([2]);
  // An edit derives a new snapshot; the failed-read warning must survive it.
  const edited = { ...opened, name: 'Edited while #2 is unreadable' };
  expect(unreadableReads(edited)).toEqual([2]);
  // Only a verified read clears the warning for that revision.
  resolvedUnreadableRead(edited, 2);
  expect(unreadableReads(edited)).toEqual([]);
});

test('a failed source resolution never overwrites an adopted history warning for the same move', async () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const example = read.move;
  const good = { ...example, name: 'Readable #1' };
  let failNewest = true;
  const rows: Revision[] = [2, 1].map((revision) => ({ revision, time: revision, status: 'draft' }));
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
      if (revision === 2 && failNewest) throw Error('IndexedDB read failed');
      return good;
    },
  };
  const open = editorMoveSource(store, async () => example);
  const opened = await open(example.id);
  adoptSourceHistory(opened);
  expect(unreadableReads(opened)).toEqual([2]);
  // A second, eventually stale resolution succeeds on #2 but is not adopted; the warning stays.
  failNewest = false;
  const stale = await open(example.id);
  expect(stale.name).toBe('Readable #1');
  expect(unreadableReads(opened)).toEqual([2]);
  // Adoption of the fresh resolution clears it.
  adoptSourceHistory(stale);
  expect(unreadableReads(opened)).toEqual([]);
});

test('a successful history list clears the stale unavailable warning and notice', async () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const example = read.move;
  let offline = true;
  const store: VersionStore = {
    async save() {
      throw Error('Unexpected save');
    },
    async ids() {
      return [];
    },
    async list() {
      if (offline) throw Error('IndexedDB read failed');
      return [];
    },
    async read() {
      throw Error('No local revision expected');
    },
  };
  const opened = await editorMoveSource(store, async () => example)(example.id);
  adoptSourceHistory(opened);
  expect(historyUnavailable(opened)).toBe(true);
  offline = false;
  const rows = await listHistory(store, example.id);
  expect(historyUnavailable(opened)).toBe(false);
  expect(unavailableNotice(rows, unreadableReads(opened), historyUnavailable(opened))).toBe('');
});

test('a successful list drops unreadable warnings for revisions no longer saved', () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const example = read.move;
  recordUnreadableRead(example, 4);
  recordUnreadableRead(example, 2);
  historyListed(example.id, [{ revision: 2, time: 0, status: 'draft' }]);
  expect(unreadableReads(example)).toEqual([2]);
  historyListed(example.id, []);
  expect(unreadableReads(example)).toEqual([]);
});

test('recording a failed re-read keeps the warning for later derived docs', () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const example = read.move;
  const derived = { ...example, name: 'Derived' };
  recordUnreadableRead(derived, 3);
  expect(unreadableReads({ ...derived, name: 'Later' })).toEqual([3]);
  resolvedUnreadableRead(derived, 3);
  expect(unreadableReads(derived)).toEqual([]);
});

test('history notice names preserved, unreadable and unavailable history without repeating it', () => {
  const rows: Revision[] = [
    { revision: 4, time: 0, status: 'unreadable' },
    { revision: 3, time: 0, status: 'unsafe' },
    { revision: 2, time: 0, status: 'draft' },
  ];
  expect(unavailableNotice(rows, [2, 2, 5])).toBe(
    '; 1 unreadable saved version(s) preserved.; 1 unsafe saved version(s) preserved.; 2 saved version(s) could not be read (#5, #2).'
  );
  expect(unavailableNotice(undefined, [], true)).toBe('; local history is unavailable.');
  const initial = unavailableNotice(undefined, [2]);
  expect(withHistoryNotice(initial, initial, initial)).toBe('Showing available file' + initial);
  expect(withHistoryNotice('Not saved: denied', initial, initial)).toBe('Not saved: denied' + initial);
  expect(withHistoryNotice('Draft saved' + initial, initial, initial)).toBe('Draft saved' + initial);
});
