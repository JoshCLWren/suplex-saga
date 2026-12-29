import { matchFiles } from '../data/moveFile/catalogue';
import { readMove, type Read } from '../data/moveFile/check';
import type { Move } from '../data/moveFile/move';
import entries from 'suplex:move-folder';

const key = 'suplex.move-imports.v1';
function stored(): unknown[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}
export function withoutImport(rows: readonly unknown[], id: string): unknown[] {
  return rows.filter((value) => !(value && typeof value === 'object' && 'id' in value && value.id === id));
}
export function withImport(rows: readonly unknown[], move: Move): unknown[] {
  return [...withoutImport(rows, move.id), move];
}
/** A draft must not silently hide a ready bundled move with the same ID. */
export function shadowsReady(bundled: Move | undefined, incoming: Move): boolean {
  return bundled?.status === 'ready' && incoming.status === 'draft';
}
export function loadMatchMoves(): void {
  const bundled = new Map<string, Move>();
  for (const [name, value] of entries) {
    const read = matchFiles.put(value, name);
    if (!read.ok) throw new Error(name + ': ' + read.problems.join('\n'));
    bundled.set(read.move.id, read.move);
  }
  for (const value of stored()) matchFiles.put(value);
  const button = document.querySelector('#import-game-move');
  const input = document.querySelector('#game-move-file');
  const status = document.querySelector('#game-move-status');
  const list = document.querySelector('#game-move-imports');
  if (!(input instanceof HTMLInputElement) || !button || !status) return;
  function refresh() {
    if (!(list instanceof HTMLElement)) return;
    list.replaceChildren();
    for (const value of stored()) {
      const read = readMove(value);
      if (!read.ok) continue;
      const row = document.createElement('div');
      row.className = 'game-move-import';
      const label = document.createElement('span');
      label.textContent = read.move.name + ' · ' + read.move.status;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'btn-retro';
      remove.textContent = 'REMOVE';
      remove.setAttribute('aria-label', 'Remove imported move ' + read.move.name);
      remove.addEventListener('click', () => {
        try {
          localStorage.setItem(key, JSON.stringify(withoutImport(stored(), read.move.id)));
        } catch {
          // The move still leaves this session; reloading may bring the saved import back.
        }
        const original = bundled.get(read.move.id);
        if (original) matchFiles.put(original);
        else matchFiles.remove(read.move.id);
        refresh();
      });
      row.append(label, remove);
      list.append(row);
    }
  }
  button.addEventListener('click', () => input.click());
  refresh();
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const checked: Read = readMove(JSON.parse(await file.text()));
      if (!checked.ok) {
        status.textContent = checked.problems.join('; ');
        return;
      }
      const original = bundled.get(checked.move.id);
      if (
        shadowsReady(original, checked.move) &&
        !window.confirm('Replace the ready bundled move "' + original?.name + '" with this draft?')
      ) {
        status.textContent = 'Kept the ready bundled move "' + original?.name + '".';
        return;
      }
      const result = matchFiles.put(checked.move);
      if (!result.ok) {
        status.textContent = result.problems.join('; ');
        return;
      }
      const message =
        result.move.name +
        (result.move.status === 'ready' ? ' is available in matches.' : ' imported as a draft; hidden from matches.');
      try {
        localStorage.setItem(key, JSON.stringify(withImport(stored(), result.move)));
        status.textContent = message;
      } catch {
        status.textContent = message + ' This session only: browser storage is unavailable.';
      }
      refresh();
    } catch (e) {
      status.textContent = e instanceof Error ? e.message : 'Could not read this move file.';
    } finally {
      input.value = '';
    }
  });
}
