/** Track imported overrides separately from the immutable bundled files. */
import { type MoveCatalogue } from './catalogue';
import { readMove, type Read } from './check';
import type { Move } from './move';

type Proposal = Extract<Read, { ok: false }> | { ok: true; move: Move; hides?: Move };
export class MoveImports {
  private readonly bundled = new Map<string, Move>();
  private readonly overrides = new Map<string, Move>();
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
    };
  }
  /** After validation and any required consent, or while reopening an existing stored import. */
  accept(value: unknown): Read {
    const read = this.catalogue.put(value);
    if (read.ok) this.overrides.set(read.move.id, read.move);
    return read;
  }
  all(): Move[] {
    return [...this.overrides.values()];
  }
  remove(id: string): { removed: Move; restored?: Move } | undefined {
    const removed = this.overrides.get(id);
    if (!removed) return undefined;
    this.overrides.delete(id);
    const restored = this.bundled.get(id);
    if (restored) this.catalogue.put(restored);
    else this.catalogue.remove(id);
    return { removed, restored };
  }
}

/** Keep unrelated and unreadable stored rows intact, even if an unreadable row names the same move. */
export function replaceStored(rows: readonly unknown[], id: string, replacement?: Move): unknown[] {
  const keep = rows.filter((row) => {
    if (!row || typeof row !== 'object' || !('id' in row) || row.id !== id) return true;
    return !readMove(row).ok;
  });
  return replacement ? [...keep, replacement] : keep;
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
