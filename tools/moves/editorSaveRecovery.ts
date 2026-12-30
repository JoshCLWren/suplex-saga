import { StaleVersionError } from './editorVersionStore';
import type { Move } from '../../src/data/moveFile/move';

interface FailedSave {
  before: Move;
  after: Move;
  ticket: number;
  error: string;
  stale: boolean;
}

/** Keep only failed, not already durable, snapshots in memory. No recovery action queues Ready. */
export function saveRecovery(
  mount: HTMLElement,
  current: () => Move | undefined,
  retrySave: (before: Move, after: Move) => Promise<boolean>
) {
  let writes = 0;
  let listening = false;
  const failed: FailedSave[] = [];
  const latest = new Map<string, number>();
  const button = document.createElement('button');
  button.type = 'button';
  button.hidden = true;
  mount.append(button);
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label', 'Unsaved edit recovery');
  dialog.style.cssText =
    'max-width:min(30rem,85vw);color:inherit;background:#172437;padding:1rem;border:1px solid #8497af';
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Recovery snapshots');
  const message = document.createElement('p');
  const action = (label: string, run: () => void | Promise<void>) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = () => void run();
    return b;
  };
  const selected = () => failed[Number(select.value)];
  const retry = action('Retry save', async () => {
    const row = selected();
    if (!row || !canRetry(row)) return;
    await retrySave(row.before, row.after);
    refresh();
  });
  const download = action('Download recovery JSON', () => {
    const row = selected();
    if (!row) return;
    // The exact editable snapshot may break move rules; recovery is not a Ready export.
    const href = URL.createObjectURL(
      new Blob([JSON.stringify(row.after, null, 2) + '\n'], { type: 'application/json' })
    );
    const link = document.createElement('a');
    link.href = href;
    link.download = row.after.id + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  });
  const discard = action('Discard unsaved edit', () => {
    const row = selected();
    if (
      !row ||
      !window.confirm(
        'Discard the recovery copy for ' +
          row.after.name +
          '? Saved versions are unchanged; any on-screen pose is not reverted.'
      )
    )
      return;
    failed.splice(failed.indexOf(row), 1);
    refresh();
  });
  dialog.append(
    select,
    message,
    retry,
    download,
    discard,
    action('Close', () => dialog.close())
  );
  document.body.append(dialog);
  const warn = (event: BeforeUnloadEvent) => {
    event.preventDefault();
    event.returnValue = '';
  };
  function canRetry(row: FailedSave) {
    const doc = current();
    // A retry must not append an older failed snapshot after a newer edit of that move.
    return (
      !row.stale &&
      !writes &&
      latest.get(row.after.id) === row.ticket &&
      (doc?.id !== row.after.id || doc === row.after)
    );
  }
  function details() {
    const row = selected();
    retry.disabled = !row || !canRetry(row);
    message.textContent = row
      ? row.error +
        (retry.disabled
          ? '. Download this snapshot to recover it without replacing newer work.'
          : '. Retry or download this snapshot.')
      : '';
  }
  function refresh() {
    const required = writes > 0 || failed.length > 0;
    if (required !== listening) {
      if (required) window.addEventListener('beforeunload', warn);
      else window.removeEventListener('beforeunload', warn);
      listening = required;
    }
    const previous = selected();
    button.hidden = !failed.length;
    button.textContent = failed.length + ' unsaved edit(s) — Recover';
    select.replaceChildren(...failed.map((row, i) => new Option(row.after.name + ' · unsaved ' + (i + 1), String(i))));
    select.value = String(Math.max(0, previous ? failed.indexOf(previous) : 0));
    details();
    if (!failed.length && dialog.open) dialog.close();
  }
  select.onchange = details;
  button.onclick = () => {
    refresh();
    dialog.showModal();
  };
  return {
    writes: () => writes,
    started(after: Move) {
      const ticket = (latest.get(after.id) ?? 0) + 1;
      latest.set(after.id, ticket);
      ++writes;
      refresh();
      return ticket;
    },
    settled() {
      --writes;
      refresh();
    },
    failed(before: Move, after: Move, ticket: number, error: unknown) {
      const existing = failed.find((row) => row.after === after);
      if (existing) {
        existing.ticket = ticket;
        existing.error = String(error);
        existing.stale = error instanceof StaleVersionError;
      } else failed.push({ before, after, ticket, error: String(error), stale: error instanceof StaleVersionError });
      refresh();
    },
    saved(before: Move, after: Move) {
      // VersionStore saves after and a same-ID before baseline. A later write can recover
      // the exact failed intermediate state already, removing the warning without a duplicate.
      for (let i = failed.length - 1; i >= 0; --i) {
        if (failed[i].after === after || (before.id === after.id && failed[i].after === before)) failed.splice(i, 1);
      }
      refresh();
    },
  };
}
