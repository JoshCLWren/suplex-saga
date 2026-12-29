import { readdirSync, readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';

vi.mock('phaser', () => ({ default: {} }));

import { readMove } from '../src/data/moveFile/check';
import { matchFiles, matchSpec } from '../src/data/moveFile/catalogue';
import { MoveImports } from '../src/data/moveFile/imports';
import { THREE_D_MOVE_IDS } from '../src/data/moves/threeD';
import { WRESTLER_TEMPLATES } from '../src/data/roster';
import {
  importStorageKey,
  persistImportHistory,
  readImportStorage,
  recoverImportStorage,
} from '../src/data/moveFile/importStorage';
import type { Move } from '../src/data/moveFile/move';
import type { VersionStore } from '../tools/moves/editorVersionStore';
import { differentBundled, registerBundled } from '../tools/moves/editorBundledChoice';
import { editorMoveSource } from '../tools/moves/editorMoveSource';

const { knownMoves } = await import('../src/scenes/battle/unitRules');

function example(): Move {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error(read.problems.join('\n'));
  return read.move;
}
function reorder(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reorder);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .reverse()
      .map(([key, child]) => [key, reorder(child)])
  );
}

test('without loaded file entries, the match menu falls back to built 3D moves and lets files override those IDs', () => {
  const unit = { moves: [], templateId: Object.keys(WRESTLER_TEMPLATES)[0] };
  const baseline = knownMoves(unit);
  expect(new Set(baseline.map((m) => m.id)).size).toBe(baseline.length);
  expect(baseline[0].id).toBe('quick_jabs');
  for (const id of THREE_D_MOVE_IDS) expect(baseline.some((m) => m.id === id)).toBe(true);
  expect(baseline.some((m) => m.id === 'moonsault')).toBe(false);

  const ready: Move = { ...example(), id: 'menu_ready_probe', name: 'Menu Ready Probe', status: 'ready' };
  expect(matchFiles.put(ready, 'menu_ready_probe.json').ok).toBe(true);
  try {
    expect(knownMoves(unit).some((m) => m.id === 'menu_ready_probe')).toBe(true);
    const draft: Move = { ...example(), id: 'body_slam', status: 'draft' };
    expect(matchFiles.put(draft, 'body_slam.json').ok).toBe(true);
    expect(knownMoves(unit).some((m) => m.id === 'body_slam')).toBe(false);
  } finally {
    matchFiles.remove('menu_ready_probe');
    matchFiles.remove('body_slam');
  }
  expect(knownMoves(unit).some((m) => m.id === 'body_slam')).toBe(true);
  expect(knownMoves(unit).some((m) => m.id === 'menu_ready_probe')).toBe(false);
});

test('a wrestler who lists a built move and signature of that name still sees it once', () => {
  const unit = {
    moves: [{ name: 'Body Slam' }],
    signatureName: 'Body Slam',
    templateId: Object.keys(WRESTLER_TEMPLATES)[0],
  };
  expect(knownMoves(unit).filter((m) => m.id === 'body_slam')).toHaveLength(1);
});

test('the real bundled inventory controls match selection by status, including a file import and restoration', () => {
  const unit = {
    moves: [{ name: 'Body Slam' }],
    signatureName: 'Quick Jabs',
    templateId: Object.keys(WRESTLER_TEMPLATES)[0],
  };
  const book = new MoveImports(matchFiles);
  const filenames = readdirSync('moves')
    .filter((name) => name.endsWith('.json') && name !== 'move.schema.json')
    .sort();
  const loaded: Move[] = [];
  // Adding or promoting authored files is legitimate. Assert the gate, not today's inventory size or all-Draft state.
  const assertMenu = () => {
    const menu = knownMoves(unit);
    expect(new Set(menu.map((m) => m.id)).size).toBe(menu.length);
    for (const file of matchFiles.all()) {
      const entries = menu.filter((m) => m.id === file.id);
      expect(entries, file.id).toEqual(file.status === 'ready' ? [matchSpec(file)] : []);
    }
    return menu;
  };
  try {
    for (const name of filenames) {
      const read = book.bundle(name, JSON.parse(readFileSync('moves/' + name, 'utf8')));
      if (!read.ok) throw Error(name + ': ' + read.problems.join('\n'));
      loaded.push(read.move);
    }
    expect([...matchFiles.all()]).toEqual(loaded);
    expect(matchFiles.ready()).toEqual(loaded.filter((file) => file.status === 'ready'));
    const baseline = assertMenu();

    const bundled = matchFiles.get('body_slam') ?? loaded[0];
    if (!bundled) return; // An empty folder is still tested above; explicit fixture tests cover imports.
    const ready: Move = { ...example(), id: bundled.id, name: 'Imported Slam', status: 'ready' };
    const proposed = book.prepare(ready);
    if (!proposed.ok) throw Error(proposed.problems.join('\n'));
    expect(book.accept(proposed.move).ok).toBe(true);
    const imported = assertMenu();
    expect(imported.filter((m) => m.id === ready.id)).toEqual([matchSpec(ready)]);
    expect(book.accept({ ...ready, results: [] }).ok).toBe(false);
    expect(assertMenu()).toEqual(imported);

    expect(book.remove(ready.id)?.restored).toEqual(bundled);
    expect(assertMenu()).toEqual(baseline);
  } finally {
    for (const file of loaded) matchFiles.remove(file.id);
  }
});

test('bundled comparison ignores member order at every depth but array order stays meaningful', async () => {
  const saved = { ...example(), id: 'bundle_order_probe' };
  registerBundled(saved.id);
  expect(await differentBundled(saved, async () => reorder(saved))).toBeUndefined();
  const changed = structuredClone(saved);
  changed.results[0].poses[0].attacker.hips.forward += 0.1;
  expect(await differentBundled(saved, async () => changed)).toEqual(changed);
  const reorderedArray = structuredClone(saved);
  reorderedArray.results.reverse();
  expect(await differentBundled(saved, async () => reorderedArray)).toEqual(reorderedArray);
});

test('the editor refuses invalid move IDs before touching storage or the network', async () => {
  const store = {
    async ids() {
      throw Error('store must not be read');
    },
    async list() {
      throw Error('store must not be read');
    },
    async read() {
      throw Error('store must not be read');
    },
    async save() {
      throw Error('store must not be written');
    },
  } satisfies VersionStore;
  const open = editorMoveSource(store, async () => {
    throw Error('network must not be used');
  });
  await expect(open('Bad ID')).rejects.toThrow(/Invalid move ID/);
  await expect(open('../etc')).rejects.toThrow(/Invalid move ID/);
});

test('unavailable import storage is reported and never overwritten or reset blindly', () => {
  let writes = 0;
  const access = () => ({
    getItem: (key: string) => {
      expect(key).toBe(importStorageKey);
      throw Error('denied');
    },
    setItem: () => {
      writes++;
    },
  });
  const ready = example();
  expect(readImportStorage(access)).toEqual({ kind: 'unavailable' });
  expect(persistImportHistory(ready.id, [], [ready], access)).toBe('unavailable');
  expect(recoverImportStorage('raw', [ready], access)).toBe('unavailable');
  expect(writes).toBe(0);
});
