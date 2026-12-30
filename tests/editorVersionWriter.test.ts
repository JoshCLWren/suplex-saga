import { afterEach, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { readMove } from '../src/data/moveFile/check';
import type { Move } from '../src/data/moveFile/move';
import { editorMoveSource, sourceRevision, adoptSourceHistory, historyListed } from '../tools/moves/editorMoveSource';
import { historyNotice } from '../tools/moves/editorHistoryNotice';
import { versionWriter } from '../tools/moves/editorVersionWriter';
import { StaleVersionError, type VersionStore } from '../tools/moves/editorVersionStore';

// The writer's recovery panel only needs these DOM operations. Using the typed document API
// after stubbing the test environment avoids assertions/casts to force fake types.
class FakeElement {
  type = '';
  hidden = false;
  disabled = false;
  open = false;
  value = '';
  textContent = '';
  style: Record<string, string> = {};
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
  constructor(
    public text: string,
    public value: string
  ) {}
}
function fakeDom() {
  vi.stubGlobal('document', { createElement: () => new FakeElement(), body: new FakeElement() });
  vi.stubGlobal('Option', FakeOption);
  vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
  return { mount: document.createElement('div'), state: document.createElement('output') };
}
afterEach(() => vi.unstubAllGlobals());

const fixture = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
if (!fixture.ok) throw Error('Invalid fixture');
const example = fixture.move;
function environment() {
  const { mount, state } = fakeDom();
  const saved = new Map<number, Move>([[1, { ...example, name: 'Previous durable version' }]]);
  let offline = false;
  let active = example;
  const store: VersionStore = {
    async list() {
      if (offline) throw Error('history unavailable');
      return [...saved.keys()].reverse().map((revision) => ({ revision, time: revision, status: 'draft' }));
    },
    async read(_, revision) {
      const move = saved.get(revision);
      if (!move) throw Error('Missing revision');
      return move;
    },
    async ids() {
      return [example.id];
    },
    async save(_, next, expected) {
      const head = [...saved.keys()].at(-1) ?? null;
      if (head !== expected) throw new StaleVersionError();
      const revision = (head ?? 0) + 1;
      saved.set(revision, next);
      return revision;
    },
  };
  const writer = versionWriter(
    store,
    mount,
    state,
    () => active,
    async (id) => {
      const rows = await store.list(id);
      historyListed(id, rows);
      return rows;
    },
    (rows) => historyNotice(active.id, rows)
  );
  return {
    store,
    writer,
    saved,
    state,
    setOffline: (value: boolean) => {
      offline = value;
    },
    setActive: (move: Move) => {
      active = move;
    },
  };
}
test('recovered unknown raw history head permits a CAS append without deleting prior versions or stale warnings', async () => {
  const { store, writer, saved, state, setOffline, setActive } = environment();
  setOffline(true);
  const opened = await editorMoveSource(store, async () => example)(example.id);
  adoptSourceHistory(opened);
  writer.observe(opened, sourceRevision(opened));
  const edited = { ...opened, name: 'New recovered edit' };
  setActive(edited);
  setOffline(false);
  await expect(writer.write(opened, edited)).resolves.toBe(true);
  expect(saved.get(1)?.name).toBe('Previous durable version');
  expect(saved.get(2)).toEqual(edited);
  expect(state.textContent).toBe('Draft saved');
});
test('an already observed head stays fenced against a competing append, including unresolved Ready checks', async () => {
  const { store, writer, saved, setOffline, setActive } = environment();
  setOffline(true);
  const opened = await editorMoveSource(store, async () => example)(example.id);
  adoptSourceHistory(opened);
  writer.observe(opened, sourceRevision(opened));
  setActive(opened);
  setOffline(false);
  await expect(writer.fresh(opened)).resolves.toBeUndefined();
  const competitor = { ...example, name: 'Other tab' };
  await store.save(example, competitor, 1);
  const next = { ...opened, name: 'Stale edit' };
  setActive(next);
  await expect(writer.write(opened, next)).resolves.toBe(false);
  expect([...saved.keys()]).toEqual([1, 2]);
  expect(saved.get(2)).toEqual(competitor);
  await expect(writer.fresh(next)).rejects.toThrow(/Another tab changed/);
});
test('an unseen import cannot pass a Ready freshness check against an existing history', async () => {
  const { writer } = environment();
  await expect(writer.fresh(example)).rejects.toThrow(/Another tab changed/);
});
