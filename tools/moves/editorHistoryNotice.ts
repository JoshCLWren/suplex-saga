import type { Revision } from './editorVersionStore';

/** Messages for saved history that the editor listed but could not safely open. */
export function unavailableNotice(rows: readonly Revision[] | undefined, failed: readonly number[] = []): string {
  const parts = (['unreadable', 'unsafe'] as const).map((status) => {
    const count = rows?.filter((row) => row.status === status).length ?? 0;
    return count ? count + ' ' + status + ' saved version(s) preserved.' : '';
  });
  const unread = [...new Set(failed)].sort((a, b) => b - a);
  if (unread.length)
    parts.push(
      unread.length +
        ' saved version(s) could not be read (' +
        unread.map((revision) => '#' + revision).join(', ') +
        ').'
    );
  return parts
    .filter(Boolean)
    .map((part) => '; ' + part)
    .join('');
}

/** Append the final history notice without repeating a warning painted synchronously before the list/read. */
export function withHistoryNotice(text: string, initial: string, notice: string): string {
  return ((text === initial ? '' : text) || 'Showing available file') + notice;
}
