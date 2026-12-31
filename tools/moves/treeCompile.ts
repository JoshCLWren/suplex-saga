/** Resolve authoring references only. The game still reads the existing explicit Move schema. */
import { resolveDefinitions } from '../choreography/referenceGraph';
import { compileSections } from '../choreography/timeline';
import type { Man } from '../../src/data/moveFile/body';
import { readMove, type Read } from '../../src/data/moveFile/check';
import type { Pose, Result } from '../../src/data/moveFile/move';
import { matches, problemsIn } from '../../src/data/moveFile/schema';
import { moveLibrary, moveTree, type MoveLibrary, type NamedPose, type Segment, type TimelineEntry } from './treeSpec';

type Pair = Pick<Pose, 'attacker' | 'defender'>;
const MAX_DEPTH = 64;
const MAX_KEYS = 10000;

/** One complete replacement per named field; tagged targets, directions and limbs remain atomic. */
function inherit(base: Man, patch?: Partial<Man>): Man {
  return { ...base, ...patch };
}

function compilePoses(rows: readonly NamedPose[]) {
  return resolveDefinitions<NamedPose, Pair>(rows, 'poses', MAX_DEPTH, (row, dependency) => {
    if (row.kind === 'pose') return { attacker: row.attacker, defender: row.defender };
    const parent = dependency(row.base);
    return { attacker: inherit(parent.attacker, row.attacker), defender: inherit(parent.defender, row.defender) };
  });
}

function compileTimelines(rows: readonly Segment[], pose: (id: string) => Pair) {
  const timeline = compileSections(rows, pose, {
    maxDepth: MAX_DEPTH,
    maxKeys: MAX_KEYS,
    minSeconds: 0,
    maxSeconds: 30,
  });
  return (entries: readonly TimelineEntry[]): Pose[] =>
    timeline(entries).map(({ id, seconds, ease, payload }) => ({ id, seconds, ease, ...payload }));
}

/** Libraries are supplied explicitly; never consult files or runtime game state here. No last-write-wins. */
export function readMoveTree(value: unknown, libraries: readonly unknown[] = []): Read {
  if (!matches(moveTree, value)) return { ok: false, problems: problemsIn(moveTree.spec, value, 'tree') };
  const valid: MoveLibrary[] = [];
  for (const [i, lib] of libraries.entries()) {
    if (!matches(moveLibrary, lib)) return { ok: false, problems: problemsIn(moveLibrary.spec, lib, `library[${i}]`) };
    valid.push(lib);
  }
  try {
    const { format: _format, poses, segments, results, ...metadata } = value;
    const pose = compilePoses([...valid.flatMap((lib) => lib.poses), ...poses]);
    const timeline = compileTimelines([...valid.flatMap((lib) => lib.segments), ...segments], pose);
    const resolved: Result[] = results.map(({ timeline: refs, ...result }) => {
      try {
        return { ...result, poses: timeline(refs) };
      } catch (error) {
        throw new Error(`result "${result.id}": ${error instanceof Error ? error.message : String(error)}`);
      }
    });
    // Make output independent of input object references, then run the existing strict semantic checker.
    return readMove(structuredClone({ ...metadata, format: '1', results: resolved }));
  } catch (error) {
    return { ok: false, problems: [error instanceof Error ? error.message : String(error)] };
  }
}
