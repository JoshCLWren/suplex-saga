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

export async function bindMovePicker(open: (value: unknown) => void, stop: () => void): Promise<void> {
  const list = await fetch('/file-moves.json');
  if (!list.ok) throw new Error('Move list unavailable');
  const names: unknown = await list.json();
  if (!Array.isArray(names)) throw new Error('Invalid move list');
  const moves = sel('move');
  for (const id of names)
    if (typeof id === 'string' && /^[a-z][a-z0-9_]*$/.test(id)) addOption(moves, id, id.replaceAll('_', ' '));
  if ([...moves.options].some((o) => o.value === 'body_slam')) moves.value = 'body_slam';
  const loadMove = async () => {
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
