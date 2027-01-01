import type { Move } from '../../src/data/moveFile/move';
import type { Piece } from './editorCreate';

/** The library is an index over real move documents, including the currently edited source, not a second pose database. */
export function poseLibrary(sources: readonly Move[], search: string): Piece[] {
  const terms = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const unique = new Set<string>();
  const rows: Piece[] = [];
  for (const source of sources) {
    if (unique.has(source.id)) continue;
    unique.add(source.id);
    const result = source.results.find((r) => r.id === 'hit');
    if (result?.headTracks?.length) continue;
    for (const key of result?.poses ?? []) {
      const words = [source.id, source.name, key.id, source.category].join(' ').toLowerCase().replaceAll('_', ' ');
      if (terms.every((t) => words.includes(t.replaceAll('_', ' ')))) rows.push({ source, from: key.id, to: key.id });
    }
  }
  return rows;
}

export function libraryPicker(
  catalog: () => readonly string[],
  load: (id: string) => Promise<Move>,
  add: (p: Piece) => void,
  report: (s: string) => void
) {
  const panel = document.createElement('fieldset');
  const title = document.createElement('legend');
  title.textContent = 'Pose library';
  const search = document.createElement('input');
  search.type = 'search';
  search.placeholder = 'Search poses by name, move or family';
  search.setAttribute('aria-label', 'Search pose library');
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Library pose');
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Add library pose';
  let sources: Move[] = [];
  let choices: Piece[] = [];
  let ticket = 0;
  function refresh() {
    choices = poseLibrary(sources, search.value);
    select.replaceChildren(...choices.map((p, i) => new Option(p.source.name + ' / ' + p.from, String(i))));
    button.disabled = choices.length === 0;
  }
  search.oninput = refresh;
  button.onclick = () => {
    const choice = choices[select.selectedIndex];
    if (choice) add(choice);
  };
  panel.append(title, search, select, button);
  async function index() {
    const current = ++ticket;
    const found: Move[] = [],
      failures: string[] = [];
    button.disabled = true;
    for (const id of catalog()) {
      try {
        found.push(await load(id));
      } catch {
        failures.push(id);
      }
      if (current !== ticket) return;
    }
    sources = found;
    refresh();
    if (failures.length) report('Some source moves could not be read: ' + failures.join(', '));
  }
  return { panel, index };
}
