import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { editorMoveSource } from '../tools/moves/editorMoveSource';
import type { VersionStore, Revision } from '../tools/moves/editorVersionStore';
import type { Move } from '../src/data/moveFile/move';

test('bundle cache never shadows a saved edit, new move or later revision', async () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const example = read.move;
  let requests = 0;
  const saved = new Map<string, { revision: Revision; move: Move }>();
  const store: VersionStore = {
    async save(_, m) {
      saved.set(m.id, {
        move: structuredClone(m),
        revision: { status: m.status, time: 0, revision: (saved.get(m.id)?.revision.revision ?? 0) + 1 },
      });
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
  expect((await resolve(example.id)).name).toBe(example.name);
  const edit = { ...example, name: 'My changed bundled move' };
  await store.save(example, edit);
  expect((await resolve(example.id)).name).toBe(edit.name);
  const local = { ...example, id: 'new_local_move', name: 'New local move' };
  await store.save(local, local);
  const reloaded = source();
  expect((await reloaded(local.id)).id).toBe(local.id);
  await store.save(local, { ...local, name: 'Later revision' });
  expect((await reloaded(local.id)).name).toBe('Later revision');
  expect(requests).toBe(1);
});

test('a damaged saved revision is reported instead of silently falling back to the bundled move', async () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const example = read.move;
  const broken: VersionStore = {
    async save() {},
    async ids() {
      return [example.id];
    },
    async list() {
      return [{ status: 'ready', time: 0, revision: 2 }];
    },
    async read() {
      return { ...example, status: 'ready', results: [] };
    },
  };
  const source = editorMoveSource(broken, async () => {
    throw Error('bundle must not be requested');
  });
  await expect(source(example.id)).rejects.toThrow(/ready move needs/);

  const unavailable: VersionStore = {
    ...broken,
    async read() {
      throw Error('Missing revision');
    },
  };
  await expect(editorMoveSource(unavailable, async () => example)(example.id)).rejects.toThrow('Missing revision');
});

test('invalid ids and mismatched or malformed bundles never load into the editor', async () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  const example = read.move;
  const never: VersionStore = {
    async save() {},
    async ids() {
      throw Error('store must not be read');
    },
    async list() {
      throw Error('store must not be read');
    },
    async read() {
      throw Error('store must not be read');
    },
  };
  await expect(editorMoveSource(never, async () => example)('../escape')).rejects.toThrow(/Invalid move ID/);
  const empty: VersionStore = {
    async save() {},
    async ids() {
      return [];
    },
    async list() {
      return [];
    },
    async read() {
      throw Error('no saved revisions');
    },
  };
  await expect(editorMoveSource(empty, async () => ({ ...example, id: 'another' }))(example.id)).rejects.toThrow(
    /Wrong move returned/
  );
  await expect(editorMoveSource(empty, async () => ({ ...example, results: 'nope' }))(example.id)).rejects.toThrow(
    /results/
  );
});
