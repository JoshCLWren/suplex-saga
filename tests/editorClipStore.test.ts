import { readFileSync } from 'node:fs';
import { beforeEach, expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { BrowserClipStore, returnedDraft, type Attachment } from '../tools/moves/reference/store';
import { clearFakeIndexedDB, fakeIndexedDB } from './support/fakeIdb';

const attachment = (
  clipId: string,
  name: string,
  moveId = 'body_slam',
  attachedAt = '2026-12-29T12:00:00.000Z'
): Attachment => ({
  moveId,
  clipId,
  name,
  mime: 'image/gif',
  bytes: new Blob(['x']),
  attachedAt,
});

function exampleMove() {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error('Invalid fixture');
  read.move.status = 'draft';
  return read.move;
}

beforeEach(() => {
  clearFakeIndexedDB();
  (globalThis as unknown as { indexedDB: unknown }).indexedDB = fakeIndexedDB();
});

test('attaching a second reference or queueing a second request keeps the first', async () => {
  const store = new BrowserClipStore();
  const move = exampleMove();
  const first = attachment('clip-one', 'first.gif'),
    second = attachment('clip-two', 'second.gif', 'body_slam', '2026-12-29T12:00:01.000Z');
  await store.put(first);
  await store.put(second);
  const one = await store.request(move, first);
  const two = await store.request(move, second);
  expect(one.requestId).not.toBe(two.requestId);
  expect(await store.pending(move.id)).toEqual(two);
  expect(await store.get(move.id)).toEqual(second);
  expect(await store.clip(move.id, first.clipId)).toEqual(first);
  expect(await store.clip(move.id, second.clipId)).toEqual(second);
  expect(await store.requestById(one.requestId)).toEqual(one);
  expect(await store.requestById(two.requestId)).toEqual(two);
  expect(await store.requestById('missing')).toBeNull();
  expect(await store.clip(move.id, 'missing')).toBeNull();
  expect(await store.clip('another_move', first.clipId)).toBeNull();
  const older = await store.requestById(one.requestId);
  const olderClip = older && (await store.clip(older.moveId, older.clipId));
  if (!older || !olderClip) throw Error('Lost the first request or clip');
  const draft = returnedDraft(
    { kind: 'suplex-clip-result', requestId: one.requestId, clipId: first.clipId, move },
    older,
    olderClip
  );
  expect(draft.id).toBe(move.id);
});
