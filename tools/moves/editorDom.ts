import { registerBundled } from './editorBundledChoice';
import type { VersionStore } from './editorVersionStore';
export function element<T extends HTMLElement>(id: string, kind: { new (): T }): T {
  const node = document.getElementById(id);
  if (!(node instanceof kind)) throw new Error('Missing ' + id);
  return node;
}
export const sel = (id: string) => element(id, HTMLSelectElement);
export const input = (id: string) => element(id, HTMLInputElement);
export const button = (id: string) => element(id, HTMLButtonElement);
export const stage = element('stage', HTMLDivElement);
export const status = element('status', HTMLParagraphElement);
export const handles = element('handles', HTMLDivElement);
export const report = (message: string) => (status.textContent = message);
export const addOption = (s: HTMLSelectElement, value: string, title = value) => s.add(new Option(title, value));

export async function bindMovePicker(
  open: (value: unknown) => void,
  stop: () => void,
  store?: VersionStore
): Promise<void> {
  const list = await fetch('/file-moves.json');
  if (!list.ok) throw new Error('Move list unavailable');
  const names: unknown = await list.json();
  if (!Array.isArray(names)) throw new Error('Invalid move list');
  const moves = sel('move');
  for (const id of names)
    if (typeof id === 'string' && /^[a-z][a-z0-9_]*$/.test(id)) {
      registerBundled(id);
      addOption(moves, id, id.replaceAll('_', ' '));
    }
  try {
    for (const id of (await store?.ids()) ?? []) {
      if (![...moves.options].some((o) => o.value === id)) addOption(moves, id, id.replaceAll('_', ' '));
    }
  } catch (e) {
    report('Local move list unavailable: ' + String(e));
  }
  if ([...moves.options].some((o) => o.value === 'body_slam')) moves.value = 'body_slam';
  const loadMove = async () => {
    try {
      if (store) {
        const latest = (await store.list(moves.value))[0];
        if (latest) {
          open(await store.read(moves.value, latest.revision));
          return;
        }
      }
    } catch (e) {
      report('Could not load local move: ' + String(e));
    }
    const response = await fetch('/moves/' + encodeURIComponent(moves.value) + '.json');
    if (!response.ok) throw new Error('Move unavailable');
    open(await response.json());
  };
  moves.onchange = () => {
    stop();
    void loadMove().catch((e) => report(String(e)));
  };
  if (moves.value) await loadMove();
}
