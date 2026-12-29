import { afterEach, expect, test, vi } from 'vitest';
import { matchFiles } from '../src/data/moveFile/catalogue';
import { readMove } from '../src/data/moveFile/check';
import { loadMatchMoves, shadowsReady, withImport, withoutImport } from '../src/ui/importMoves';
import bodySlamJson from './fixtures/body_slam.json';

const KEY = 'suplex.move-imports.v1';
const parsed = readMove(bodySlamJson);
if (!parsed.ok) throw Error('Bad fixture');
const bodySlam = parsed.move;

class FakeElement {
  children: FakeElement[] = [];
  textContent = '';
  className = '';
  attributes: Record<string, string> = {};
  listeners: Record<string, Array<(...args: unknown[]) => void>> = {};
  setAttribute(name: string, value: string) {
    this.attributes[name] = value;
  }
  addEventListener(type: string, fn: (...args: unknown[]) => void) {
    (this.listeners[type] ??= []).push(fn);
  }
  append(...nodes: FakeElement[]) {
    this.children.push(...nodes);
  }
  replaceChildren(...nodes: FakeElement[]) {
    this.children = nodes;
  }
}
class FakeInput extends FakeElement {
  files: Array<{ text: () => Promise<string> }> | null = null;
  value = '';
  clicked = 0;
  click() {
    this.clicked++;
  }
  async select(text: string) {
    this.files = [{ text: async () => text }];
    await this.listeners.change?.[0]?.();
  }
}

interface Mounted {
  button: FakeElement;
  input: FakeInput;
  status: FakeElement;
  list: FakeElement;
  store: Map<string, string>;
  setAnswer(value: boolean): void;
}

let answer = false;
function mount(stored?: string): Mounted {
  const store = new Map<string, string>();
  if (stored !== undefined) store.set(KEY, stored);
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
  const button = new FakeElement(),
    input = new FakeInput(),
    status = new FakeElement(),
    list = new FakeElement();
  vi.stubGlobal('HTMLElement', FakeElement);
  vi.stubGlobal('HTMLInputElement', FakeInput);
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('window', { confirm: () => answer });
  vi.stubGlobal('document', {
    querySelector: (selector: string) =>
      ({
        '#import-game-move': button,
        '#game-move-file': input,
        '#game-move-status': status,
        '#game-move-imports': list,
      })[selector] ?? null,
    createElement: () => new FakeElement(),
  });
  loadMatchMoves();
  return { button, input, status, list, store, setAnswer: (value) => (answer = value) };
}

afterEach(() => vi.unstubAllGlobals());

test('an imported move replaces by id without duplicates and can be removed', () => {
  const first = { ...bodySlam, id: 'my_slam', name: 'My Slam' };
  const rows = withImport([], first);
  expect(rows).toHaveLength(1);
  expect(withImport(rows, { ...first, name: 'Renamed Slam' })).toHaveLength(1);
  expect(withoutImport(withImport(rows, first), 'my_slam')).toEqual([]);
  expect(withoutImport([null, { id: 'other' }], 'my_slam')).toEqual([null, { id: 'other' }]);
});

test('a draft import warns before hiding a ready bundled move', () => {
  const bundled = { ...bodySlam, id: 'ready_slam', status: 'ready' as const };
  const draft = { ...bundled, status: 'draft' as const };
  expect(shadowsReady(bundled, draft)).toBe(true);
  expect(shadowsReady(bundled, bundled)).toBe(false);
  expect(shadowsReady(undefined, draft)).toBe(false);
});

test('declining the warning keeps the ready bundled move and stores no import', async () => {
  const { input, list, status, store } = mount();
  expect(matchFiles.get('ready_slam')?.status).toBe('ready');
  answer = false;
  await input.select(JSON.stringify({ ...bodySlam, id: 'ready_slam', name: 'Draft Slam', status: 'draft' }));
  expect(matchFiles.get('ready_slam')?.status).toBe('ready');
  expect(status.textContent).toContain('Kept the ready bundled move');
  expect(store.get(KEY)).toBeUndefined();
  expect(list.children).toHaveLength(0);
});

test('accepting the warning shadows the bundled move until its import is removed', async () => {
  const { input, list, store } = mount();
  answer = true;
  await input.select(JSON.stringify({ ...bodySlam, id: 'ready_slam', name: 'Draft Slam', status: 'draft' }));
  expect(matchFiles.get('ready_slam')?.name).toBe('Draft Slam');
  expect(JSON.parse(store.get(KEY) ?? '[]')).toHaveLength(1);
  expect(list.children).toHaveLength(1);
  const remove = list.children[0].children.find((node) => node.textContent === 'REMOVE');
  if (!remove) throw Error('No remove button rendered');
  answer = false;
  remove.listeners.click?.[0]?.();
  expect(matchFiles.get('ready_slam')?.name).toBe('Ready Slam');
  expect(matchFiles.get('ready_slam')?.status).toBe('ready');
  expect(store.get(KEY)).toBe('[]');
  expect(list.children).toHaveLength(0);
});

test('a damaged saved import list is ignored and the bundled moves still load', () => {
  for (const stored of ['not json', '{"id":"body_slam"}', '[null, {"id":"broken"}]']) {
    matchFiles.remove('broken');
    mount(stored);
    expect(matchFiles.get('body_slam')?.name).toBe(bodySlam.name);
    expect(matchFiles.get('broken')).toBeUndefined();
  }
});
