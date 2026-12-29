import { afterEach, expect, test, vi } from 'vitest';
import { matchFiles } from '../src/data/moveFile/catalogue';
import { loadMatchMoves } from '../src/ui/importMoves';
import bodySlam from './fixtures/body_slam.json';

const KEY = 'suplex.move-imports.v1';

class FakeInput {
  files: Array<{ text: () => Promise<string> }> | null = null;
  value = '';
  clicked = 0;
  private change: (() => void | Promise<void>) | undefined;
  addEventListener(type: string, listener: () => void | Promise<void>) {
    if (type === 'change') this.change = listener;
  }
  click() {
    this.clicked++;
  }
  async select(text: string) {
    this.files = [{ text: async () => text }];
    await this.change?.();
  }
}

function mount(stored?: string) {
  const map = new Map<string, string>();
  if (stored !== undefined) map.set(KEY, stored);
  const storage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  };
  const button = {
    onclick: undefined as (() => void) | undefined,
    addEventListener: (_: string, fn: () => void) => (button.onclick = fn),
  };
  const status = { textContent: '' };
  const input = new FakeInput();
  vi.stubGlobal('HTMLInputElement', FakeInput);
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('document', {
    querySelector: (selector: string) =>
      ({ '#import-game-move': button, '#game-move-file': input, '#game-move-status': status })[selector] ?? null,
  });
  loadMatchMoves();
  return { button, input, status, storage };
}

afterEach(() => vi.unstubAllGlobals());

test('a damaged or non-array local import store never stops the bundled moves loading', () => {
  for (const stored of ['not json', '{"id":"body_slam"}', '[null, {"id":"broken"}]']) {
    const { button, input } = mount(stored);
    expect(matchFiles.get('body_slam')?.name, stored).toBe(bodySlam.name);
    expect(matchFiles.get('body_slam')?.status, stored).toBe('draft');
    expect(matchFiles.get('broken'), stored).toBeUndefined();
    button.onclick?.();
    expect(input.clicked).toBe(1);
  }
});

test('the import picker persists a valid move, replaces the same id and keeps state on bad files', async () => {
  const { input, status, storage } = mount();
  const ready = { ...bodySlam, id: 'imported_test', name: 'Imported Test', status: 'ready' };
  await input.select(JSON.stringify(ready));
  expect(status.textContent).toBe('Imported Test is available in matches.');
  expect(matchFiles.get('imported_test')?.status).toBe('ready');
  expect(input.value).toBe('');
  const stored = (): Array<{ id: string; status: string; name: string }> => JSON.parse(storage.getItem(KEY) ?? '[]');
  expect(stored()).toHaveLength(1);

  const draft = { ...ready, name: 'Imported Draft', status: 'draft' };
  await input.select(JSON.stringify(draft));
  expect(status.textContent).toBe('Imported Draft imported as a draft; hidden from matches.');
  expect(matchFiles.get('imported_test')?.name).toBe('Imported Draft');
  expect(matchFiles.get('imported_test')?.status).toBe('draft');
  expect(stored()).toHaveLength(1);
  expect(stored()[0].name).toBe('Imported Draft');

  const kept = storage.getItem(KEY);
  await input.select('{broken');
  expect(status.textContent).not.toBe('');
  expect(storage.getItem(KEY)).toBe(kept);
  await input.select(JSON.stringify({ ...ready, results: [] }));
  expect(status.textContent).toContain('ready move needs');
  expect(storage.getItem(KEY)).toBe(kept);
  expect(matchFiles.get('imported_test')?.name).toBe('Imported Draft');
});
