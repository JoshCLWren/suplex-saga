import { afterEach, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { readMove } from '../src/data/moveFile/check';
import { versionWriter } from '../tools/moves/editorVersionWriter';
import {
  adoptSourceHistory,
  editorMoveSource,
  historyUnavailable,
  listHistory,
  sourceRevision,
  unreadableReads,
} from '../tools/moves/editorMoveSource';
import { unavailableNotice } from '../tools/moves/editorHistoryNotice';
import { StaleVersionError, type Revision, type VersionStore } from '../tools/moves/editorVersionStore';
import type { Move } from '../src/data/moveFile/move';

class FakeElement {
  type = '';
  hidden = false;
  disabled = false;
  open = false;
  value = '';
  textContent = '';
  style: Record<string, string> = {};
  onclick?: () => void;
  onchange?: () => void;
  children: unknown[] = [];
  append(...nodes: unknown[]) {
    this.children.push(...nodes);
  }
  replaceChildren(...nodes: unknown[]) {
    this.children = nodes;
  }
  setAttribute() {}
  showModal() {
    this.open = true;
  }
  close() {
    this.open = false;
  }
}

class FakeOption {
  text: string;
  value: string;
  constructor(text: string, value: string) {
    this.text = text;
    this.value = value;
  }
}

const fixture = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
if (!fixture.ok) throw new Error('Invalid fixture');
const baseMove = fixture.move;

function fakeDom() {
  const document = { createElement: () => new FakeElement(), body: new FakeElement() };
  vi.stubGlobal('document', document);
  vi.stubGlobal('Option', FakeOption);
  vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
  return {
    mount: new FakeElement() as unknown as HTMLElement,
    state: new FakeElement() as unknown as HTMLElement,
  };
}

function moveCopy(name: string): Move {
  const copy = structuredClone(baseMove);
  copy.name = name;
  return copy;
}

afterEach(() => vi.unstubAllGlobals());

function storeWith(behaviors: {
  list: () => Promise<Revision[]>;
  save: (expected: number | null) => Promise<number>;
}): VersionStore {
  return {
    list: behaviors.list,
    save: (_, __, expected) => behaviors.save(expected),
    async ids() {
      return [];
    },
    async read() {
      throw Error('not needed');
    },
  };
}

test('a failed first save does not poison Ready version checks for a new import', async () => {
  const { mount, state } = fakeDom();
  const before = moveCopy('Before');
  const next = moveCopy('After');
  let listCalls = 0;
  let saves = 0;
  const store = storeWith({
    async list() {
      listCalls++;
      if (listCalls === 1) throw Error('IndexedDB read failed');
      return [];
    },
    async save() {
      saves++;
      return 1;
    },
  });
  const writer = versionWriter(
    store,
    mount,
    state,
    () => next,
    async () => [],
    () => ''
  );

  await expect(writer.write(before, next)).resolves.toBe(false);
  expect(saves).toBe(0);

  await expect(writer.fresh(next)).resolves.toBeUndefined();
  await expect(writer.write(before, next)).resolves.toBe(true);
  expect(saves).toBe(1);
});

test('a fresh check still rejects when another tab advanced the saved revision', async () => {
  const { mount, state } = fakeDom();
  const before = moveCopy('Before');
  const next = moveCopy('After');
  const revision = (n: number): Revision => ({ status: 'draft', time: 0, revision: n });
  let stored: Revision | null = null;
  const store = storeWith({
    async list() {
      return stored ? [stored] : [];
    },
    async save() {
      stored = revision(1);
      return 1;
    },
  });
  const writer = versionWriter(
    store,
    mount,
    state,
    () => next,
    async () => [],
    () => ''
  );

  await expect(writer.write(before, next)).resolves.toBe(true);
  stored = revision(2);
  await expect(writer.fresh(next)).rejects.toThrow(/Another tab changed this move/);
});

test('a passed Ready check for a new import does not adopt a save that arrives before the write', async () => {
  const { mount, state } = fakeDom();
  const before = moveCopy('Before');
  const next = moveCopy('After');
  const revision = (n: number): Revision => ({ status: 'draft', time: 0, revision: n });
  let stored: Revision | null = null;
  const saved: Array<number | null> = [];
  const store = storeWith({
    async list() {
      return stored ? [stored] : [];
    },
    async save(expected) {
      saved.push(expected);
      if (expected !== (stored?.revision ?? null)) throw new StaleVersionError();
      stored = revision(expected === null ? 1 : expected + 1);
      return stored.revision;
    },
  });
  const writer = versionWriter(
    store,
    mount,
    state,
    () => next,
    async () => [],
    () => ''
  );

  await expect(writer.fresh(next)).resolves.toBeUndefined();
  stored = revision(1);
  await expect(writer.write(before, next)).resolves.toBe(false);
  expect(saved).toEqual([null]);
  expect(stored.revision).toBe(1);
});

test('a recovered history list after an unavailable open saves with the actual head instead of conflicting', async () => {
  const { mount, state } = fakeDom();
  const before = moveCopy('Before');
  const next = moveCopy('After');
  const revision = (n: number): Revision => ({ status: 'draft', time: n, revision: n });
  let stored: Revision | null = null;
  let offline = true;
  const store: VersionStore = {
    async list() {
      if (offline) throw Error('IndexedDB read failed');
      return stored ? [stored] : [];
    },
    async save(_before, _after, expected) {
      if (expected !== (stored?.revision ?? null)) throw new StaleVersionError();
      stored = revision(expected === null ? 1 : expected + 1);
      return stored.revision;
    },
    async ids() {
      return [];
    },
    async read() {
      throw Error('Not needed');
    },
  };
  const opened = await editorMoveSource(store, async () => before)(before.id);
  adoptSourceHistory(opened);
  expect(historyUnavailable(opened)).toBe(true);
  const writer = versionWriter(
    store,
    mount,
    state,
    () => opened,
    async () => [],
    () => ''
  );
  writer.observe(opened, sourceRevision(opened));
  stored = revision(1);
  offline = false;
  await expect(writer.write(opened, next)).resolves.toBe(true);
  expect(stored.revision).toBe(2);
});

test('a non-catalog import after an unavailable open clears the notice once the save list succeeds', async () => {
  const { mount, state } = fakeDom();
  const before = moveCopy('Before');
  const next = moveCopy('After');
  let offline = true;
  let stored: Revision | null = null;
  const store: VersionStore = {
    async list() {
      if (offline) throw Error('IndexedDB read failed');
      return stored ? [stored] : [];
    },
    async save(_before, _after, expected) {
      if (expected !== (stored?.revision ?? null)) throw new StaleVersionError();
      stored = { status: 'draft', time: 1, revision: (expected ?? 0) + 1 };
      return stored.revision;
    },
    async ids() {
      return [];
    },
    async read() {
      throw Error('Not needed');
    },
  };
  const opened = await editorMoveSource(store, async () => before)(before.id);
  adoptSourceHistory(opened);
  expect(historyUnavailable(opened)).toBe(true);
  const writer = versionWriter(
    store,
    mount,
    state,
    () => opened,
    async (id) => listHistory(store, id),
    (rows) => unavailableNotice(rows, unreadableReads(opened), historyUnavailable(opened))
  );
  offline = false;
  await expect(writer.write(opened, next)).resolves.toBe(true);
  expect(state.textContent).toBe('Draft saved');
});
