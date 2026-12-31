import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { matches, toJsonSchema } from '../src/data/moveFile/schema';
import { readMoveTree } from '../tools/moves/treeCompile';
import { moveLibrary, moveTree, type MoveLibrary, type MoveTree } from '../tools/moves/treeSpec';

const input = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
function fixtures() {
  const tree = input('move-trees/examples/camel_clutch.tree.json');
  const lib = input('move-trees/examples/camel_clutch.library.json');
  if (!matches(moveTree, tree) || !matches(moveLibrary, lib)) throw new Error('Example fixtures invalid');
  return { tree, lib };
}
const resolve = (tree: MoveTree, libs: MoveLibrary[] = []) => {
  const result = readMoveTree(tree, libs);
  if (!result.ok) throw new Error(result.problems.join('\n'));
  return result.move;
};
const fail = (tree: unknown, libs: unknown[] = []) => {
  const result = readMoveTree(tree, libs);
  if (result.ok) throw new Error('Expected invalid tree');
  return result.problems.join('\n');
};

test('published author schemas are generated from the same definitions', async () => {
  for (const [name, schema] of [
    ['tree', moveTree],
    ['library', moveLibrary],
  ] as const) {
    await expect(
      JSON.stringify(
        { $schema: 'https://json-schema.org/draft/2020-12/schema', ...toJsonSchema(schema.spec) },
        null,
        2
      ) + '\n'
    ).toMatchFileSnapshot(`../move-trees/${name}.schema.json`);
  }
});

test('exact semantic parity with the existing Ready Camel Clutch, all branches, contacts and hold loop', () => {
  const { tree, lib } = fixtures();
  const explicit = input('moves/camel_clutch.json');
  expect(resolve(tree, [lib])).toEqual(explicit);
  const read = readMove(explicit);
  expect(read.ok).toBe(true);
  expect(tree.results[0].heldLoopFrom).toBe('wrench_relaxed');
  expect(tree.results[0].heldPose).toBe('hold');
  expect(tree.results[0].timeline[0]).toEqual({ kind: 'segment', ref: 'clutch_entry' });
  expect(tree.results[2].timeline[0]).toEqual(tree.results[0].timeline[0]);
});

test('compilation is deterministic, forward references are valid and inputs/output do not alias', () => {
  const { tree, lib } = fixtures();
  const previous = structuredClone({ tree, lib });
  const result = resolve(tree, [lib]);
  expect(JSON.stringify(resolve(tree, [lib]))).toBe(JSON.stringify(result));
  expect({ tree, lib }).toEqual(previous);
  const sibling = structuredClone(result.results[1].poses[0]);
  result.results[0].poses[0].attacker.hips.up += 1;
  expect(result.results[1].poses[0]).toEqual(sibling);
  expect(resolve(tree, [lib])).toEqual(input('moves/camel_clutch.json'));
  // Definitions can be presented in any order; the explicit timeline, not row order, controls playback.
  tree.poses.reverse();
  lib.poses.reverse();
  lib.segments.reverse();
  expect(resolve(tree, [lib])).toEqual(input('moves/camel_clutch.json'));
});

test('same tree works with explicit libraries or a single embedded document; shared edit affects all branches', () => {
  const { tree, lib } = fixtures();
  const embedded = { ...tree, poses: [...lib.poses, ...tree.poses], segments: [...lib.segments, ...tree.segments] };
  expect(resolve(embedded)).toEqual(resolve(tree, [lib]));
  const ready = lib.poses.find((p) => p.id === 'clutch_ready');
  if (ready?.kind !== 'pose') throw new Error('Fixture ready missing');
  ready.attacker.head.nod = 17;
  const move = resolve(tree, [lib]);
  expect(move.results.map((r) => r.poses[0].attacker.head.nod)).toEqual([17, 17, 17]);
  expect(move.results[0].poses[0].attacker.hips).toEqual(ready.attacker.hips);
});

test('absence and duplicate ids fail rather than resolving arbitrary library order', () => {
  const { tree, lib } = fixtures();
  expect(fail(tree)).toContain('missing "clutch_ready"');
  expect(fail(tree, [lib, lib])).toContain('duplicate id "clutch_ready"');
  const shadow = { ...lib, poses: [], segments: lib.segments };
  expect(fail(tree, [lib, shadow])).toContain('segments: duplicate id');
  tree.poses.push({ kind: 'inherit', id: 'unreferenced_missing', base: 'missing' });
  expect(fail(tree, [lib])).toContain('missing "missing"');
});

test('unused pose cycles and segment cycles have explicit paths', () => {
  const { tree, lib } = fixtures();
  const cyclicPoses = {
    ...tree,
    poses: [
      ...tree.poses,
      { kind: 'inherit', id: 'loop_a', base: 'loop_b' },
      { kind: 'inherit', id: 'loop_b', base: 'loop_a' },
    ],
  };
  expect(fail(cyclicPoses, [lib])).toContain('poses: cycle loop_a -> loop_b -> loop_a');
  tree.segments.push(
    { id: 'loop_a', timeline: [{ kind: 'segment', ref: 'loop_b' }] },
    { id: 'loop_b', timeline: [{ kind: 'segment', ref: 'loop_a' }] }
  );
  expect(fail(tree, [lib])).toContain('segments: cycle loop_a -> loop_b -> loop_a');
});

test('unused segment references, empty sections and duplicated timeline ids are rejected', () => {
  const { tree, lib } = fixtures();
  tree.segments.push({ id: 'typo', timeline: [{ kind: 'segment', ref: 'absent' }] });
  expect(fail(tree, [lib])).toContain('segments: missing "absent"');
  tree.segments[0].timeline = [];
  expect(fail(tree, [lib])).toContain('segments: empty segment "typo"');
  tree.segments = [];
  tree.results[0].timeline = [
    { kind: 'segment', ref: 'clutch_start' },
    { kind: 'segment', ref: 'clutch_start', offset: 0.2 },
  ];
  expect(fail(tree, [lib])).toContain('duplicate key "ready"');
});

test('explicit segment offset and namespace permit repeated sections, preserving order without invented bridges', () => {
  const { tree, lib } = fixtures();
  const original = resolve(tree, [lib]);
  const hit = tree.results[0];
  // Use the single shared start stance twice, then the original hit. Keep the reference metadata valid.
  hit.timeline = [
    { kind: 'segment', ref: 'clutch_start', prefix: 'first' },
    { kind: 'segment', ref: 'clutch_start', offset: 0.1, prefix: 'second' },
    { kind: 'segment', ref: 'clutch_entry', offset: 0.2 },
    ...hit.timeline.slice(1).map((e) => (e.kind === 'key' ? { ...e, seconds: e.seconds + 0.2 } : e)),
  ];
  const resolved = resolve(tree, [lib]).results[0];
  expect(resolved.poses.slice(0, 3).map((p) => [p.id, p.seconds])).toEqual([
    ['first_ready', 0],
    ['second_ready', 0.1],
    ['ready', 0.2],
  ]);
  expect(resolved.poses[0].attacker).toEqual(original.results[0].poses[0].attacker);
  expect(resolved.heldLoopFrom).toBe(hit.heldLoopFrom);
  hit.timeline[2] = { kind: 'segment', ref: 'clutch_entry', offset: 0.05 };
  expect(fail(tree, [lib])).toContain('not strictly increasing');
});

test('partial patches are strict, single-parent replacements and tagged targets are atomic', () => {
  const { tree, lib } = fixtures();
  const badPatch = { kind: 'inherit', id: 'bad', base: 'clutch_ready', attacker: { leftHand: { shape: 'fist' } } };
  expect(fail({ ...tree, poses: [...tree.poses, badPatch] }, [lib])).toContain('leftHand.target');
  expect(fail({ ...tree, poses: [...tree.poses, { ...badPatch, attacker: { invented: 1 } }] }, [lib])).toContain(
    'unknown field'
  );
  expect(
    fail({ ...tree, poses: [...tree.poses, { kind: 'inherit', id: 'bad', base: ['clutch_ready', 'clutch_lower'] }] }, [
      lib,
    ])
  ).toContain('.base: expected text');
  expect(
    fail(
      {
        ...tree,
        poses: [...tree.poses, { kind: 'inherit', id: 'bad', base: 'clutch_ready', attacker: { facing: 9999 } }],
      },
      [lib]
    )
  ).toContain('at most 1080');
});

test('the compiled Move must pass existing semantic constraints, not just tree shape', () => {
  const { tree, lib } = fixtures();
  tree.results[0].impact = { pose: 'missing_impact', sound: 'hit' };
  expect(fail(tree, [lib])).toContain('no pose called "missing_impact"');
  tree.results[0].impact = { pose: 'tableau', sound: 'hit' };
  tree.results[0].heldLoopFrom = 'release';
  expect(fail(tree, [lib])).toContain('heldLoopFrom must name');
  tree.results[0].heldLoopFrom = 'wrench_relaxed';
  tree.results.pop();
  expect(fail(tree, [lib])).toContain('a ready move needs a "blocked" result');
});

test('namespaces prevent ambiguous ids and offset bounds are checked after expansion', () => {
  const { tree, lib } = fixtures();
  tree.results[0].timeline = [
    { kind: 'segment', ref: 'clutch_start', prefix: 'same' },
    { kind: 'segment', ref: 'clutch_start', prefix: 'same', offset: 1 },
  ];
  expect(fail(tree, [lib])).toContain('duplicate key "same_ready"');
  tree.results[0].timeline = [{ kind: 'segment', ref: 'clutch_entry', offset: 30 }];
  expect(fail(tree, [lib])).toContain('out of range');
});

test('absolute pose and segment nesting limits do not depend on name or memoization order', () => {
  const { tree, lib } = fixtures();
  for (const descending of [false, true]) {
    const name = (index: number) => 'zz' + String(descending ? 90 - index : index).padStart(2, '0');
    const posing = structuredClone(lib);
    const sequencing = structuredClone(lib);
    for (let index = 0; index < 63; index++) {
      posing.poses.push({ kind: 'inherit', id: name(index), base: index ? name(index - 1) : 'clutch_ready' });
      sequencing.segments.push({
        id: name(index),
        timeline: [{ kind: 'segment', ref: index ? name(index - 1) : 'clutch_start' }],
      });
    }
    expect(readMoveTree(tree, [posing]).ok).toBe(true);
    expect(readMoveTree(tree, [sequencing]).ok).toBe(true);
    posing.poses.push({ kind: 'inherit', id: name(63), base: name(62) });
    sequencing.segments.push({ id: name(63), timeline: [{ kind: 'segment', ref: name(62) }] });
    expect(fail(tree, [posing])).toContain('poses: nesting exceeds 64');
    expect(fail(tree, [sequencing])).toContain('segments: nesting exceeds 64');
  }
});
