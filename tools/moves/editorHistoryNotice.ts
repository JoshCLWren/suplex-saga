import type { Revision } from './editorVersionStore';

/** Messages for saved history that the editor listed or reached but could not safely open. */
export function unavailableNotice(
  rows: readonly Revision[] | undefined,
  failed: readonly number[] = [],
  listUnavailable = false
): string {
  const parts: string[] = [];
  if (listUnavailable) parts.push('local history is unavailable.');
  for (const status of ['unreadable', 'unsafe'] as const) {
    const count = rows?.filter((row) => row.status === status).length ?? 0;
    if (count) parts.push(count + ' ' + status + ' saved version(s) preserved.');
  }
  const unread = [...new Set(failed)].sort((a, b) => b - a);
  if (unread.length)
    parts.push(
      unread.length +
        ' saved version(s) could not be read (' +
        unread.map((revision) => '#' + revision).join(', ') +
        ').'
    );
  return parts.map((part) => '; ' + part).join('');
}

/** Append the final history notice without repeating a warning painted synchronously before the list/read. */
export function withHistoryNotice(text: string, initial: string, notice: string): string {
  if (!notice) return text === initial ? '' : text;
  if (text === initial || !text) return 'Showing available file' + notice;
  return text.endsWith(notice) ? text : text + notice;
}
