/** Resolve authoring references only. The game still reads the existing explicit Move schema. */
import { resolveDefinitions } from '../choreography/referenceGraph';
import { compileSectionsWithProvenance } from '../choreography/timeline';
import {
  materializationBudget,
  type MaterializationBudget,
  type MaterializationCounts,
} from '../choreography/materialization';
import type { Man } from '../../src/data/moveFile/body';
import { readMove, type Read } from '../../src/data/moveFile/check';
import type { Move, Pose, Result } from '../../src/data/moveFile/move';
import { matches, problemsIn } from '../../src/data/moveFile/schema';
import { moveLibrary, moveTree, type MoveLibrary, type NamedPose, type Segment, type TimelineEntry } from './treeSpec';
import {
  definitionOrigins,
  inheritOwners,
  originalOwners,
  type MoveTreeProvenance,
  type PairOwners,
} from './treeProvenance';

type Pair = Pick<Pose, 'attacker' | 'defender'>;
type Payload = { pair: Pair; owners: PairOwners };
const MAX_DEPTH = 64;
const MAX_KEYS = 10000;

/** One complete replacement per named field; tagged targets, directions and limbs remain atomic. */
function inherit(base: Man, patch?: Partial<Man>): Man {
  return { ...base, ...patch };
}

function compilePoses(rows: readonly NamedPose[], budget: MaterializationBudget) {
  return resolveDefinitions<NamedPose, Payload>(
    rows,
    'poses',
    MAX_DEPTH,
    (row, dependency) => {
      if (row.kind === 'pose')
        return { pair: { attacker: row.attacker, defender: row.defender }, owners: originalOwners(row.id) };
      const parent = dependency(row.base);
      return {
        pair: {
          attacker: inherit(parent.pair.attacker, row.attacker),
          defender: inherit(parent.pair.defender, row.defender),
        },
        owners: inheritOwners(parent.owners, row.id, row.attacker, row.defender),
      };
    },
    budget
  );
}

function compileTimelines(rows: readonly Segment[], pose: (id: string) => Payload, budget: MaterializationBudget) {
  const timeline = compileSectionsWithProvenance(
    rows,
    pose,
    {
      maxDepth: MAX_DEPTH,
      maxKeys: MAX_KEYS,
      minSeconds: 0,
      maxSeconds: 30,
    },
    budget
  );
  return (entries: readonly TimelineEntry[]) => timeline(entries);
}

export type ReadWithProvenance =
  { ok: true; move: Move; provenance: MoveTreeProvenance } | { ok: false; problems: string[] };

/** Libraries are supplied explicitly; never consult files or runtime game state here. No last-write-wins. */
export function readMoveTreeWithProvenance(
  value: unknown,
  libraries: readonly unknown[] = [],
  limits?: MaterializationCounts
): ReadWithProvenance {
  if (!matches(moveTree, value)) return { ok: false, problems: problemsIn(moveTree.spec, value, 'tree') };
  const valid: MoveLibrary[] = [];
  for (const [i, lib] of libraries.entries()) {
    if (!matches(moveLibrary, lib)) return { ok: false, problems: problemsIn(moveLibrary.spec, lib, `library[${i}]`) };
    valid.push(lib);
  }
  try {
    const budget = materializationBudget(limits);
    const { format: _format, poses, segments, results, ...metadata } = value;
    const pose = compilePoses([...valid.flatMap((lib) => lib.poses), ...poses], budget);
    const timeline = compileTimelines([...valid.flatMap((lib) => lib.segments), ...segments], pose, budget);
    const traces: MoveTreeProvenance['results'] = [];
    const resolved: Result[] = results.map(({ timeline: refs, ...result }) => {
      try {
        const keys = timeline(refs);
        traces.push({
          id: result.id,
          keys: keys.map(({ id, seconds, origin, payload }) => ({ id, seconds, origin, owners: payload.owners })),
        });
        return {
          ...result,
          poses: keys.map(({ id, seconds, ease, payload }) => ({ id, seconds, ease, ...payload.pair })),
        };
      } catch (error) {
        throw new Error(`result "${result.id}": ${error instanceof Error ? error.message : String(error)}`);
      }
    });
    // Move output and sidecar are independent of input objects. No runtime format change.
    const read = readMove(structuredClone({ ...metadata, format: '1', results: resolved }));
    if (!read.ok) return read;
    return {
      ...read,
      provenance: { definitions: definitionOrigins(value, valid), results: traces, work: budget.counts() },
    };
  } catch (error) {
    return { ok: false, problems: [error instanceof Error ? error.message : String(error)] };
  }
}

/** Existing compiler API, including error form. Provenance and work counts are deliberately not game data. */
export function readMoveTree(value: unknown, libraries: readonly unknown[] = []): Read {
  const read = readMoveTreeWithProvenance(value, libraries);
  return read.ok ? { ok: true, move: read.move } : read;
}
