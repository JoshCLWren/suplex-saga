import { matchFiles } from '../data/moveFile/catalogue';
import { MoveImports, importReads } from '../data/moveFile/imports';
import {
  importStorageKey,
  persistImportHistory,
  readImportStorage,
  recoverImportStorage,
  type StorageWrite,
} from '../data/moveFile/importStorage';
import entries from 'suplex:move-folder';

const corruptNotice =
  'Saved move imports are unreadable. Back up the raw data, then reset storage to keep this session’s imports.';
function storageNotice(result: StorageWrite): string {
  switch (result) {
    case 'ok':
      return '';
    case 'corrupt':
      return ' This session only: ' + corruptNotice;
    case 'quota':
      return ' This session only: browser import storage is full.';
    case 'changed':
      return ' Saved data changed since the backup; back it up again before resetting.';
    case 'unavailable':
      return ' This session only: browser storage is unavailable.';
  }
}
function downloadBackup(raw: string) {
  // A JSON string preserves even malformed JSON or unusual Unicode without reinterpretation.
  const blob = new Blob([JSON.stringify({ key: importStorageKey, raw }, null, 2)], { type: 'application/json' });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = 'suplex-move-imports-backup.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1500);
}

export function loadMatchMoves(): void {
  const book = new MoveImports(matchFiles);
  const reads = importReads();
  for (const [name, value] of entries) {
    const read = book.bundle(name, value);
    if (!read.ok) throw new Error(name + ': ' + read.problems.join('\n'));
  }
  const initial = readImportStorage();
  if (initial.kind === 'ok') for (const value of initial.rows) book.accept(value);
  const button = document.querySelector('#import-game-move');
  const input = document.querySelector('#game-move-file');
  const status = document.querySelector('#game-move-status');
  const list = document.querySelector('#game-move-imports');
  if (!(input instanceof HTMLInputElement) || !button || !status || !(list instanceof HTMLElement)) return;
  const picker: HTMLInputElement = input;
  const notice: Element = status;
  let backedUpRaw: string | undefined;
  if (initial.kind === 'corrupt') notice.textContent = corruptNotice;
  else if (initial.kind === 'unavailable') notice.textContent = 'Browser import storage is unavailable.';

  function action(name: string, run: () => void) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = 'btn-retro';
    element.textContent = name;
    element.onclick = run;
    return element;
  }
  function showRecovery(raw: string, mount: HTMLElement) {
    const backup = action('BACK UP RAW IMPORTS', () => {
      const current = readImportStorage();
      if (current.kind !== 'corrupt') {
        notice.textContent = 'Saved storage changed; review the current state.';
        showImports();
        return;
      }
      downloadBackup(current.raw);
      backedUpRaw = current.raw;
      notice.textContent = 'Raw import backup downloaded. Reset only after keeping that file.';
      showImports();
    });
    const reset = action('RESET IMPORT STORAGE', () => {
      if (
        backedUpRaw === undefined ||
        !window.confirm(
          'Reset unreadable saved imports using the moves imported in this session? Keep your downloaded backup.'
        )
      )
        return;
      reads.cancel();
      picker.value = '';
      const result = recoverImportStorage(backedUpRaw, book.history());
      backedUpRaw = undefined;
      notice.textContent =
        result === 'ok' ? 'Import storage reset. Current session imports are saved.' : storageNotice(result).trim();
      showImports();
    });
    reset.disabled = backedUpRaw !== raw;
    mount.append(backup, reset);
  }
  function showImports() {
    if (!(list instanceof HTMLElement)) return;
    list.replaceChildren();
    const state = readImportStorage();
    list.hidden = !book.all().length && state.kind !== 'corrupt';
    if (state.kind === 'corrupt') showRecovery(state.raw, list);
    for (const move of book.all()) {
      const row = document.createElement('div');
      row.className = 'game-import-row';
      const label = document.createElement('span');
      const count = book.history(move.id).length;
      label.textContent =
        move.name +
        ' (' +
        (move.status === 'ready' ? 'Ready' : 'Draft') +
        ')' +
        (count > 1 ? ' · ' + count + ' imports' : '');
      const remove = action(count > 1 ? 'REMOVE / RESTORE' : 'REMOVE', () => {
        reads.cancel();
        picker.value = '';
        const result = book.remove(move.id);
        if (!result) return;
        const saved = persistImportHistory(move.id, book.history(move.id));
        notice.textContent =
          'Removed ' +
          result.removed.name +
          (result.restored
            ? '; restored ' +
              (result.source === 'import' ? 'previous imported ' : 'bundled ') +
              result.restored.name +
              ' (' +
              result.restored.status +
              ').'
            : '.') +
          storageNotice(saved);
        showImports();
      });
      remove.setAttribute('aria-label', 'Remove ' + move.name);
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
      const confirmText = proposal.hides
        ? 'Import this Draft instead of the Ready move "' + proposal.hides.name + '"? It will disappear from matches.'
        : proposal.replaces
          ? 'Replace imported move "' + proposal.replaces.name + '" with "' + proposal.move.name + '"?'
          : '';
      if (
        confirmText &&
        !window.confirm(confirmText + (proposal.replaces ? ' The previous import is kept; Remove restores it.' : ''))
      ) {
        status.textContent = proposal.hides
          ? 'Kept ' + proposal.hides.name + ' Ready; draft not imported.'
          : 'Kept ' + proposal.replaces?.name + '; replacement not imported.';
        return;
      }
      const result = book.accept(proposal.move);
      if (!result.ok) {
        status.textContent = result.problems.join('; ');
        return;
      }
      const saved = persistImportHistory(result.move.id, book.history(result.move.id));
      const message =
        result.move.name +
        (result.move.status === 'ready' ? ' is available in matches.' : ' imported as a draft; hidden from matches.');
      status.textContent = message + storageNotice(saved);
      showImports();
    } catch (e) {
      if (active()) status.textContent = e instanceof Error ? e.message : 'Could not read this move file.';
    } finally {
      if (active()) input.value = '';
    }
  });
}
