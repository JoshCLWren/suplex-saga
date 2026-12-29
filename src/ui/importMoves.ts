import { matchFiles } from '../data/moveFile/catalogue';
import { MoveImports, importReads, replaceStored } from '../data/moveFile/imports';
import type { Move } from '../data/moveFile/move';
import entries from 'suplex:move-folder';

const key = 'suplex.move-imports.v1';
/** Undefined means we cannot safely rewrite the stored value; leave it intact. */
function imported(): unknown[] | undefined {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value : undefined;
  } catch {
    return undefined;
  }
}
function persist(id: string, replacement?: Move): boolean {
  try {
    const before = imported();
    if (!before) return false;
    localStorage.setItem(key, JSON.stringify(replaceStored(before, id, replacement)));
    return true;
  } catch {
    return false;
  }
}

export function loadMatchMoves(): void {
  const book = new MoveImports(matchFiles);
  const reads = importReads();
  for (const [name, value] of entries) {
    const read = book.bundle(name, value);
    if (!read.ok) throw new Error(name + ': ' + read.problems.join('\n'));
  }
  for (const value of imported() ?? []) book.accept(value);
  const button = document.querySelector('#import-game-move');
  const input = document.querySelector('#game-move-file');
  const status = document.querySelector('#game-move-status');
  const list = document.querySelector('#game-move-imports');
  if (!(input instanceof HTMLInputElement) || !button || !status || !(list instanceof HTMLElement)) return;
  const picker: HTMLInputElement = input;
  const notice: Element = status;

  function showImports() {
    if (!(list instanceof HTMLElement)) return;
    list.replaceChildren();
    list.hidden = !book.all().length;
    for (const move of book.all()) {
      const row = document.createElement('div');
      row.className = 'game-import-row';
      const label = document.createElement('span');
      label.textContent = move.name + ' (' + (move.status === 'ready' ? 'Ready' : 'Draft') + ')';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'btn-retro';
      remove.textContent = 'REMOVE';
      remove.setAttribute('aria-label', 'Remove ' + move.name);
      remove.onclick = () => {
        reads.cancel();
        picker.value = '';
        const result = book.remove(move.id);
        if (!result) return;
        const saved = persist(move.id);
        notice.textContent =
          'Removed ' +
          result.removed.name +
          (result.restored
            ? '; restored bundled ' + result.restored.name + ' (' + result.restored.status + ').'
            : '.') +
          (saved ? '' : ' This session only: saved imports could not be updated.');
        showImports();
      };
      row.append(label, remove);
      list.append(row);
    }
  }
  showImports();

  button.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const active = reads.start();
    const file = input.files?.[0];
    if (!file) return;
    try {
      const value: unknown = JSON.parse(await file.text());
      if (!active()) return;
      const proposal = book.prepare(value);
      if (!proposal.ok) {
        status.textContent = proposal.problems.join('; ');
        return;
      }
      if (
        proposal.hides &&
        !window.confirm(
          'Import this Draft instead of the Ready move "' + proposal.hides.name + '"? It will disappear from matches.'
        )
      ) {
        status.textContent = 'Kept ' + proposal.hides.name + ' Ready; draft not imported.';
        return;
      }
      const result = book.accept(proposal.move);
      if (!result.ok) {
        status.textContent = result.problems.join('; ');
        return;
      }
      const saved = persist(result.move.id, result.move);
      const message =
        result.move.name +
        (result.move.status === 'ready' ? ' is available in matches.' : ' imported as a draft; hidden from matches.');
      status.textContent = message + (saved ? '' : ' This session only: browser storage is unavailable.');
      showImports();
    } catch (e) {
      if (active()) status.textContent = e instanceof Error ? e.message : 'Could not read this move file.';
    } finally {
      if (active()) input.value = '';
    }
  });
}
