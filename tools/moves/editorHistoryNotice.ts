import { historyProblems } from './editorMoveSource';
import type { Revision } from './editorVersionStore';

export function historyNotice(id: string, rows?: readonly Revision[]): string {
  const { failed, listUnavailable } = historyProblems(id);
  const parts: string[] = [];
  if (listUnavailable) parts.push('local history is unavailable.');
  for (const status of ['unreadable', 'unsafe'] as const) {
    const count = rows?.filter((row) => row.status === status).length ?? 0;
    if (count) parts.push(count + ' ' + status + ' saved version(s) preserved.');
  }
  if (failed.length)
    parts.push(
      'Could not read saved version(s) ' +
        [...failed]
          .sort((a, b) => b - a)
          .map((n) => '#' + n)
          .join(', ') +
        '; preserved.'
    );
  return parts.map((part) => '; ' + part).join('');
}
export function replaceHistoryNotice(text: string, previous: string, notice: string): string {
  const prefix = previous && text.endsWith(previous) ? text.slice(0, -previous.length) : text;
  return notice ? (prefix || 'Showing available file') + notice : prefix;
}
