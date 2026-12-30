import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import type { Move } from '../src/data/moveFile/move';
import type { Revision, VersionStore } from '../tools/moves/editorVersionStore';
import { editorMoveSource } from '../tools/moves/editorMoveSource';
import { draftBackup, readEditableMove } from '../tools/moves/editorDraftRead';
import { markReady } from '../tools/moves/editorTimeline';
import { exportMove } from '../tools/moves/editorEdit';

function splash() {
  const valid = readMove(JSON.parse(readFileSync('moves/top_rope_splash.json', 'utf8')));
  if (!valid.ok) throw Error(valid.problems.join('\n'));
  const local = { ...valid.move, id: 'local_splash', status: 'draft' as const };
  const broken = structuredClone(local);
  broken.results[0].poses[0].attacker.hips = { from: 'start', forward: 0, up: 1, right: 0 };
  return { local, broken };
}

test('local-only navigable draft reopens despite a game-rule fault, without bundle lookup or data loss', async () => {
  const { local, broken } = splash();
  expect(readMove(broken).ok).toBe(false);
  const parsed = readEditableMove(broken);
  expect(parsed.ok).toBe(true);
  if (parsed.ok) expect(parsed.warnings.join(' ')).toContain('diving move starts');
  const docs = new Map<number, Move>([[1, broken]]);
  const rows: Revision[] = [{ revision: 1, time: 1, status: 'draft' }];
  const store: VersionStore = {
    async ids() {
      return [local.id];
    },
    async list() {
      return rows;
    },
    async read(_, revision) {
      const doc = docs.get(revision);
      if (!doc) throw Error('Missing');
      return doc;
    },
    async save(_, doc, expected) {
      expect(expected).toBe(1);
      docs.set(2, doc);
      rows.unshift({ revision: 2, time: 2, status: doc.status });
      return 2;
    },
  };
  let fetches = 0;
  const open = () =>
    editorMoveSource(store, async () => {
      fetches++;
      throw Error('No bundled file');
    });
  const restored = await open()(local.id);
  expect(restored).toEqual(broken);
  expect(restored).not.toBe(broken);
  expect(fetches).toBe(0);
  expect(() => markReady(restored)).toThrow(/diving move starts/);
  expect(() => exportMove(restored)).toThrow(/diving move starts/);
  await store.save(restored, local, 1);
  expect(await open()(local.id)).toEqual(local);
  expect(rows).toHaveLength(2);
  expect(docs.get(1)).toEqual(broken);
  expect(readMove(local).ok).toBe(true);
});

test('ready rule violations, malformed shape, or unusable timelines are not accepted by editor parser', () => {
  const { broken } = splash();
  expect(readEditableMove({ ...broken, status: 'ready' }).ok).toBe(false);
  expect(readEditableMove({ ...broken, results: 'broken' }).ok).toBe(false);
  const missing = structuredClone(broken);
  missing.results[0].poses = [];
  expect(readEditableMove(missing).ok).toBe(false);
  const duplicate = structuredClone(broken);
  duplicate.results[0].poses[1].id = duplicate.results[0].poses[0].id;
  expect(readEditableMove(duplicate).ok).toBe(false);
});

test('unsafe revision is retained and skipped, with specific recovery warning if it is the only row', async () => {
  const { local, broken } = splash();
  const rows: Revision[] = [
    { revision: 2, time: 2, status: 'unsafe' },
    { revision: 1, time: 1, status: 'draft' },
  ];
  const store: VersionStore = {
    async ids() {
      return [local.id];
    },
    async list() {
      return rows;
    },
    async read(_, revision) {
      if (revision !== 1) throw Error('Unsafe row must not be read');
      return local;
    },
    async save() {
      throw Error('Unexpected save');
    },
  };
  const open = editorMoveSource(store, async () => {
    throw Error('No bundled file');
  });
  expect(await open(local.id)).toEqual(local);
  rows.pop();
  await expect(open(broken.id)).rejects.toThrow(/unsafe timeline history is preserved/);
  expect(rows).toHaveLength(1);
});

test('backup keeps a rule-broken navigable Draft exact, never declaring it Ready', () => {
  const { local, broken } = splash();
  expect(JSON.parse(draftBackup(local))).toEqual(local);
  const bytes = draftBackup(broken);
  const backup: unknown = JSON.parse(bytes);
  expect(backup).toEqual(broken);
  expect(readEditableMove(backup).ok).toBe(true);
  expect(readMove(backup).ok).toBe(false);
  expect(() => exportMove(broken)).toThrow(/diving move starts/);
  expect(() => markReady(broken)).toThrow(/diving move starts/);
  expect(() => draftBackup({ ...local, status: 'ready' })).toThrow(/Draft/);
  const unsafe = structuredClone(broken);
  unsafe.results[0].poses[1].id = unsafe.results[0].poses[0].id;
  expect(() => draftBackup(unsafe)).toThrow(/structurally editable Draft/);
});
