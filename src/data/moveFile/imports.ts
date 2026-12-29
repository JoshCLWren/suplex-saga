/** Track imported overrides separately from the immutable bundled files. */
import { type MoveCatalogue } from './catalogue';
import { readMove, type Read } from './check';
import type { Move } from './move';

type Proposal = Extract<Read, { ok: false }> | { ok: true; move: Move; hides?: Move; replaces?: Move };
export class MoveImports {
  private readonly bundled = new Map<string, Move>();
  private readonly overrides = new Map<string, Move[]>();
  constructor(private readonly catalogue: MoveCatalogue) {}

  bundle(filename: string, value: unknown): Read {
    const read = this.catalogue.put(value, filename);
    if (read.ok) this.bundled.set(read.move.id, read.move);
    return read;
  }
  prepare(value: unknown): Proposal {
    const read = readMove(value);
    if (!read.ok) return read;
    const current = this.catalogue.get(read.move.id);
    return {
      ...read,
      hides: current?.status === 'ready' && read.move.status === 'draft' ? current : undefined,
      replaces: this.overrides.get(read.move.id)?.at(-1),
    };
  }
  /** After validation and any required consent, or while reopening an existing stored import. */
  accept(value: unknown): Read {
    const read = this.catalogue.put(value);
    if (read.ok) {
      const versions = this.overrides.get(read.move.id) ?? [];
      versions.push(read.move);
      this.overrides.set(read.move.id, versions);
    }
    return read;
  }
  all(): Move[] {
    return [...this.overrides.values()].map((versions) => versions[versions.length - 1]);
  }
  /** Every stored import, oldest first; a single ID keeps the versions it replaced. */
  history(id?: string): Move[] {
    return id === undefined ? [...this.overrides.values()].flat() : [...(this.overrides.get(id) ?? [])];
  }
  remove(id: string): { removed: Move; restored?: Move } | undefined {
    const versions = this.overrides.get(id);
    const removed = versions?.pop();
    if (!removed) return undefined;
    const previous = versions?.at(-1);
    if (!previous) this.overrides.delete(id);
    const restored = previous ?? this.bundled.get(id);
    if (restored) this.catalogue.put(restored);
    else this.catalogue.remove(id);
    return { removed, restored };
  }
}

/** Keep unrelated and unreadable stored rows intact, even if an unreadable row names the same move. */
export function replaceStored(rows: readonly unknown[], id: string, replacement?: Move | readonly Move[]): unknown[] {
  const keep = rows.filter((row) => {
    if (!row || typeof row !== 'object' || !('id' in row) || row.id !== id) return true;
    return !readMove(row).ok;
  });
  const added = replacement === undefined ? [] : Array.isArray(replacement) ? replacement : [replacement];
  return [...keep, ...added];
}

/** File reads may finish in reverse order. Only the newest picker interaction may apply a change. */
export function importReads() {
  let ticket = 0;
  return {
    start() {
      const current = ++ticket;
      return () => current === ticket;
    },
    cancel() {
      ticket++;
    },
  };
}
