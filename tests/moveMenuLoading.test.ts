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

test('a stored Ready import stays selectable after reload and removing it restores the bundle', () => {
  const unit = {
    moves: [{ name: 'Body Slam' }],
    signatureName: 'Quick Jabs',
    templateId: Object.keys(WRESTLER_TEMPLATES)[0],
  };
  const bundled: Move = { ...example(), id: 'body_slam', name: 'Body Slam', status: 'draft' };
  const imported: Move = {
    ...example(),
    id: 'body_slam',
    name: 'Body Slam',
    status: 'ready',
    rules: { ...example().rules, power: 6 },
  };
  let raw: string | null = null;
  const access = () => ({
    getItem: () => raw,
    setItem: (_key: string, value: string) => {
      raw = value;
    },
  });
  try {
    // First session: the bundled file is a Draft, so the stored Ready import overrides it.
    const first = new MoveImports(matchFiles);
    expect(first.bundle('body_slam.json', bundled).ok).toBe(true);
    expect(first.accept(imported).ok).toBe(true);
    expect(persistImportHistory(imported.id, [], [imported], access)).toBe('ok');
    expect(knownMoves(unit).filter((m) => m.id === 'body_slam')).toEqual([matchSpec(imported)]);

    // Reload: a fresh game bundles the file first, then replays saved imports from storage.
    matchFiles.remove('body_slam');
    const reloaded = new MoveImports(matchFiles);
    expect(reloaded.bundle('body_slam.json', bundled).ok).toBe(true);
    const stored = readImportStorage(access);
    expect(stored.kind).toBe('ok');
    if (stored.kind === 'ok') for (const row of stored.rows) reloaded.accept(row);
    expect(knownMoves(unit).filter((m) => m.id === 'body_slam')).toEqual([matchSpec(imported)]);
    expect(reloaded.remove('body_slam')?.restored).toEqual(bundled);
    expect(knownMoves(unit).some((m) => m.id === 'body_slam')).toBe(false);
  } finally {
    matchFiles.remove('body_slam');
  }
});

test('a reloaded multi-version import history applies the newest version and Remove walks back through imports', () => {
  const unit = {
    moves: [{ name: 'Body Slam' }],
    signatureName: 'Quick Jabs',
    templateId: Object.keys(WRESTLER_TEMPLATES)[0],
  };
  const bundled: Move = { ...example(), id: 'body_slam', name: 'Body Slam', status: 'draft' };
  // An earlier session imported a Draft, then imported a Ready promotion of the same move.
  const earlier: Move = { ...bundled, rules: { ...bundled.rules, power: 4 } };
  const newest: Move = { ...bundled, status: 'ready', rules: { ...bundled.rules, power: 6 } };
  let raw: string | null = null;
  const access = () => ({
    getItem: () => raw,
    setItem: (_key: string, value: string) => {
      raw = value;
    },
  });
  try {
    expect(persistImportHistory(bundled.id, [], [earlier, newest], access)).toBe('ok');
    const reloaded = new MoveImports(matchFiles);
    expect(reloaded.bundle('body_slam.json', bundled).ok).toBe(true);
    const stored = readImportStorage(access);
    expect(stored.kind).toBe('ok');
    if (stored.kind === 'ok') for (const row of stored.rows) reloaded.accept(row);
    // The newest stored version, not the oldest, is what the match menu offers after reload.
    expect(knownMoves(unit).filter((m) => m.id === 'body_slam')).toEqual([matchSpec(newest)]);
    // Remove restores the earlier imported Draft (still hidden), then the bundled Draft.
    expect(reloaded.remove('body_slam')?.restored).toEqual(earlier);
    expect(knownMoves(unit).some((m) => m.id === 'body_slam')).toBe(false);
    expect(matchFiles.get('body_slam')).toEqual(earlier);
    expect(reloaded.remove('body_slam')?.restored).toEqual(bundled);
    expect(matchFiles.get('body_slam')).toEqual(bundled);
    expect(reloaded.remove('body_slam')).toBeUndefined();
  } finally {
    matchFiles.remove('body_slam');
  }
});

test('a reloaded Draft and Ready promotion over a bundled Ready walks back through the Draft to the bundle', () => {
  const unit = {
    moves: [{ name: 'Body Slam' }],
    signatureName: 'Quick Jabs',
    templateId: Object.keys(WRESTLER_TEMPLATES)[0],
  };
  const bundled: Move = { ...example(), id: 'body_slam', name: 'Body Slam', status: 'ready' };
  // Shipped Ready -> owner imports a Draft to polish it -> marks the polished version Ready.
  const draft: Move = {
    ...bundled,
    name: 'Polished Slam',
    status: 'draft',
    rules: { ...bundled.rules, power: 6 },
  };
  const promoted: Move = { ...draft, status: 'ready' };
  let raw: string | null = null;
  const access = () => ({
    getItem: () => raw,
    setItem: (_key: string, value: string) => {
      raw = value;
    },
  });
  try {
    expect(persistImportHistory(bundled.id, [], [draft, promoted], access)).toBe('ok');
    const reloaded = new MoveImports(matchFiles);
    expect(reloaded.bundle('body_slam.json', bundled).ok).toBe(true);
    const stored = readImportStorage(access);
    expect(stored.kind).toBe('ok');
    if (stored.kind === 'ok') for (const row of stored.rows) reloaded.accept(row);
    expect(matchFiles.get(bundled.id)).toEqual(promoted);
    expect(knownMoves(unit).filter((m) => m.id === bundled.id)).toEqual([matchSpec(promoted)]);

    // Removing the promotion reveals the older imported Draft, which is hidden from matches.
    expect(reloaded.remove(bundled.id)).toEqual({ removed: promoted, restored: draft, source: 'import' });
    expect(matchFiles.get(bundled.id)).toEqual(draft);
    expect(knownMoves(unit).some((m) => m.id === bundled.id)).toBe(false);

    // Removing that Draft reveals the shipped Ready move again.
    expect(reloaded.remove(bundled.id)).toEqual({ removed: draft, restored: bundled, source: 'bundle' });
    expect(matchFiles.get(bundled.id)).toEqual(bundled);
    expect(knownMoves(unit).filter((m) => m.id === bundled.id)).toEqual([matchSpec(bundled)]);
    expect(reloaded.remove(bundled.id)).toBeUndefined();
  } finally {
    matchFiles.remove(bundled.id);
  }
});

test('a reloaded Ready import for a move created in the editor is selectable and fully removed', () => {
  const unit = {
    moves: [{ name: 'Body Slam' }],
    signatureName: 'Quick Jabs',
    templateId: Object.keys(WRESTLER_TEMPLATES)[0],
  };
  // A new ID created in the editor has no bundled file in moves/. The boot replay must still carry it.
  const created: Move = { ...example(), id: 'editor_new_slam', name: 'Editor New Slam', status: 'ready' };
  let raw: string | null = null;
  const access = () => ({
    getItem: () => raw,
    setItem: (_key: string, value: string) => {
      raw = value;
    },
  });
  try {
    expect(persistImportHistory(created.id, [], [created], access)).toBe('ok');
    const reloaded = new MoveImports(matchFiles);
    const stored = readImportStorage(access);
    expect(stored.kind).toBe('ok');
    if (stored.kind === 'ok') for (const row of stored.rows) reloaded.accept(row);
    expect(matchFiles.get(created.id)).toEqual(created);
    expect(knownMoves(unit).filter((m) => m.id === created.id)).toEqual([matchSpec(created)]);
    expect(reloaded.remove(created.id)).toEqual({ removed: created });
    expect(matchFiles.get(created.id)).toBeUndefined();
    expect(knownMoves(unit).some((m) => m.id === created.id)).toBe(false);
    expect(persistImportHistory(created.id, [created], [], access)).toBe('ok');
    expect(readImportStorage(access)).toEqual({ kind: 'ok', rows: [] });
  } finally {
    matchFiles.remove(created.id);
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
