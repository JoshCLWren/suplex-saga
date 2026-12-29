import { matchFiles } from '../data/moveFile/catalogue';
import type { Read } from '../data/moveFile/check';
import entries from 'suplex:move-folder';

const key = 'suplex.move-imports.v1';
function imported(): unknown[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}
export function loadMatchMoves(): void {
  for (const [name, value] of entries) {
    const read = matchFiles.put(value, name);
    if (!read.ok) throw new Error(name + ': ' + read.problems.join('\n'));
  }
  for (const value of imported()) matchFiles.put(value);
  const button = document.querySelector('#import-game-move');
  const input = document.querySelector('#game-move-file');
  const status = document.querySelector('#game-move-status');
  if (!(input instanceof HTMLInputElement) || !button || !status) return;
  button.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const value: unknown = JSON.parse(await file.text());
      const result: Read = matchFiles.put(value);
      if (!result.ok) {
        status.textContent = result.problems.join('; ');
        return;
      }
      const others = imported().filter((v) => !(v && typeof v === 'object' && 'id' in v && v.id === result.move.id));
      const message =
        result.move.name +
        (result.move.status === 'ready' ? ' is available in matches.' : ' imported as a draft; hidden from matches.');
      try {
        localStorage.setItem(key, JSON.stringify([...others, result.move]));
        status.textContent = message;
      } catch {
        status.textContent = message + ' This session only: browser storage is unavailable.';
      }
    } catch (e) {
      status.textContent = e instanceof Error ? e.message : 'Could not read this move file.';
    } finally {
      input.value = '';
    }
  });
}
