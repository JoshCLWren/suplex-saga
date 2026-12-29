/** The same validation boundary serves shipped files and owner imports. Drafts shadow older clips too. */
import { readMove, type Read } from './check';
import type { Move, Result } from './move';
import type { MoveSpec, Stance } from '../moves/format';

const STANCE: Record<Result['attackerEnds'], Stance> = {
  standing: 'up',
  turned_away: 'back',
  down: 'down',
  on_top_rope: 'top',
};
export const matchStance = (value: Result['attackerEnds']): Stance => STANCE[value];
export function resultOf(move: Move, outcome: 'land' | 'block' | 'dodge'): Result | undefined {
  return move.results.find((r) => r.id === (outcome === 'land' ? 'hit' : outcome === 'block' ? 'blocked' : 'miss'));
}
export function matchSpec(move: Move): MoveSpec {
  const hit = resultOf(move, 'land');
  return {
    id: move.id,
    name: move.name,
    group: move.category,
    keys: [],
    rules: { ...move.rules, foe: move.rules.foe.map(matchStance), leaves: hit ? matchStance(hit.defenderEnds) : 'up' },
  };
}
export class MoveCatalogue {
  private readonly files = new Map<string, Move>();
  put(value: unknown, filename?: string): Read {
    const result = readMove(value);
    if (!result.ok) return result;
    if (filename && filename !== result.move.id + '.json')
      return { ok: false, problems: [filename + ': id must match the file name.'] };
    this.files.set(result.move.id, result.move);
    return result;
  }
  remove(id: string): void {
    this.files.delete(id);
  }
  get(id: string): Move | undefined {
    return this.files.get(id);
  }
  ready(): Move[] {
    return [...this.files.values()].filter((m) => m.status === 'ready');
  }
  all(): IterableIterator<Move> {
    return this.files.values();
  }
}
export const matchFiles = new MoveCatalogue();
