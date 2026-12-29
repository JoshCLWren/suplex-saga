import type { Move } from './move';
import { replaceStored } from './imports';

export const importStorageKey = 'suplex.move-imports.v1';
type Access = () => Pick<Storage, 'getItem' | 'setItem'>;
const browser: Access = () => localStorage;
export type StoredImports =
  { kind: 'ok'; rows: unknown[] } | { kind: 'corrupt'; raw: string } | { kind: 'unavailable' };
export type StorageWrite = 'ok' | 'corrupt' | 'unavailable' | 'quota' | 'changed';

export function readImportStorage(access: Access = browser): StoredImports {
  let raw: string | null;
  try {
    raw = access().getItem(importStorageKey);
  } catch {
    return { kind: 'unavailable' };
  }
  if (raw === null) return { kind: 'ok', rows: [] };
  try {
    const rows: unknown = JSON.parse(raw);
    if (Array.isArray(rows)) return { kind: 'ok', rows };
  } catch {
    // Distinct from unavailable storage: this exact string can be backed up.
  }
  return { kind: 'corrupt', raw };
}
function write(rows: readonly unknown[], access: Access): StorageWrite {
  try {
    access().setItem(importStorageKey, JSON.stringify(rows));
    return 'ok';
  } catch (e) {
    return e instanceof Error && e.name === 'QuotaExceededError' ? 'quota' : 'unavailable';
  }
}
export function persistImportHistory(id: string, history: readonly Move[], access: Access = browser): StorageWrite {
  const before = readImportStorage(access);
  return before.kind === 'ok' ? write(replaceStored(before.rows, id, history), access) : before.kind;
}
/** Reset only the exact raw value backed up by the owner; never rewrite a newer value. */
export function recoverImportStorage(raw: string, history: readonly Move[], access: Access = browser): StorageWrite {
  const before = readImportStorage(access);
  if (before.kind === 'unavailable') return 'unavailable';
  if (before.kind !== 'corrupt' || before.raw !== raw) return 'changed';
  return write(history, access);
}
