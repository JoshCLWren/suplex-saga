import { independentHeadMessage } from '../../src/data/moveFile/headTracks';
import { readMove, type Read } from '../../src/data/moveFile/check';
import type { Move, Result } from '../../src/data/moveFile/move';
import { matches } from '../../src/data/moveFile/schema';
import { readMoveTree } from './treeCompile';
import { moveLibrary, moveTree, type MoveLibrary, type TimelineEntry } from './treeSpec';

export interface TreeRow {
  label: string;
  entries: readonly string[];
}
export interface TreeOutcome {
  outcome: Result['id'];
  source: readonly string[];
  resolved: readonly { key: string; seconds: number }[];
}
export interface TreePreview {
  move: Move;
  libraries: readonly TreeRow[];
  branches: readonly TreeOutcome[];
  physical: 'unchecked';
}
export type TreePreviewRead = { ok: true; preview: TreePreview } | Extract<Read, { ok: false }>;

function describe(entry: TimelineEntry): string {
  if (entry.kind === 'key') return `${entry.id} @ ${entry.seconds}s ← ${entry.pose}`;
  const offset = entry.offset ? ` + ${entry.offset}s` : '';
  const prefix = entry.prefix ? ` (key prefix: ${entry.prefix})` : '';
  return `Segment ${entry.ref}${offset}${prefix}`;
}

function library(label: string, source: Pick<MoveLibrary, 'poses' | 'segments'>): TreeRow {
  return {
    label,
    entries: [
      ...source.poses.map((p) => (p.kind === 'inherit' ? `Pose ${p.id} ← ${p.base}` : `Pose ${p.id}`)),
      ...source.segments.map((s) => `Segment ${s.id} · ${s.timeline.map(describe).join(' → ')}`),
    ],
  };
}

/** The compiler is the only expansion/validation authority. This adapter only describes the source and its result. */
export function inspectMoveTree(value: unknown, libraries: readonly unknown[] = []): TreePreviewRead {
  const checked = readMoveTree(value, libraries);
  if (!checked.ok) return checked;
  if (!matches(moveTree, value)) return { ok: false, problems: ['Source is not a move-tree/1 document.'] };
  return {
    ok: true,
    preview: {
      move: checked.move,
      libraries: [
        library('Embedded definitions', value),
        ...libraries.flatMap((item, i) => (matches(moveLibrary, item) ? [library(`Library ${i + 1}`, item)] : [])),
      ],
      branches: checked.move.results.map((r, i) => ({
        outcome: r.id,
        source: value.results[i].timeline.map(describe),
        resolved: r.poses.map((p) => ({ key: p.id, seconds: p.seconds })),
      })),
      physical: 'unchecked',
    },
  };
}

/** A resolved copy never edits its authoring source or shadows any existing editor move. */
export function treeDraft(preview: TreePreview, id: string, existing: readonly string[]): Read {
  if (preview.move.results.some((r) => r.headTracks?.length)) return { ok: false, problems: [independentHeadMessage] };
  if (id === preview.move.id || existing.includes(id)) {
    return { ok: false, problems: ['Choose a new move ID. The tree source and existing moves are not overwritten.'] };
  }
  return readMove(structuredClone({ ...preview.move, id, status: 'draft' }));
}
