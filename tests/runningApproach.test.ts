import { expect, it } from 'vitest';
import { completeMoves } from '../tools/moves/segments/catalogue';
import { runningApproach, stationaryPartnerLibrary } from '../tools/moves/segments/runningApproach';
import { readMoveTree } from '../tools/moves/treeCompile';
import type { MoveTree } from '../tools/moves/treeSpec';

const source = completeMoves().find((m) => m.id === 'running_lariat');
if (!source) throw Error('Missing running reference');
const hit = source.results.find((r) => r.id === 'hit');
if (!hit) throw Error('Missing running hit');
const entry = hit.poses[0];
const candidateEntry = { hips: { ...entry.attacker.hips, forward: -2.35, right: -0.42 }, facing: 0 };
const approach = runningApproach(source, candidateEntry);

it('retains both authored planted intervals and source travel speed when turned toward the target', () => {
  const keys = approach.keys;
  expect(keys).toHaveLength(13);
  expect(keys.at(-1)?.seconds).toBe(0.47);
  const last = keys.at(-1)?.value;
  if (!last) throw Error('Missing approach end');
  expect(last.hips.forward - candidateEntry.hips.forward).toBeCloseTo(1.504, 3);
  expect(last.hips.right).toBeCloseTo(candidateEntry.hips.right, 3);
  const supports = [
    { foot: 'rightFoot', start: 'start', end: 'gather' },
    { foot: 'leftFoot', start: 'straighten', end: 'draw' },
    { foot: 'rightFoot', start: 'cock', end: 'load' },
  ];
  for (const span of supports) {
    const { start, end } = span;
    const foot = span.foot === 'leftFoot' ? 'leftFoot' : 'rightFoot';
    const a = keys.findIndex((k) => k.id === start);
    const b = keys.findIndex((k) => k.id === end);
    const target = keys[a].value[foot].target;
    expect(target).toMatchObject({ kind: 'space', up: 0 });
    for (const k of keys.slice(a, b + 1)) expect(k.value[foot].target).toEqual(target);
  }
});
it.each(['anvil_lariat', 'thunder_lariat'])(
  'binds the same approach as a named source segment for %s without a strike',
  (id) => {
    const { results: _results, format: _format, ...metadata } = source;
    const lib = stationaryPartnerLibrary(approach, entry.defender, 'running_approach');
    const { poses: _poses, ...result } = hit;
    const tree: MoveTree = {
      ...metadata,
      id,
      format: 'move-tree/1',
      status: 'draft',
      sizeOverrides: [],
      poses: [],
      segments: [],
      results: [
        {
          ...result,
          id: 'miss',
          attackerEnds: 'standing',
          defenderEnds: 'standing',
          impact: null,
          contacts: [],
          props: [],
          timeline: [{ kind: 'segment', ref: 'running_approach' }],
        },
      ],
    };
    const compiled = readMoveTree(tree, [lib]);
    expect(compiled.ok, compiled.ok ? 'compiled' : compiled.problems.join('; ')).toBe(true);
    if (!compiled.ok) throw Error(compiled.problems.join('; '));
    expect(compiled.move.results[0].poses.map((p) => p.attacker)).toEqual(approach.keys.map((k) => k.value));
    expect(compiled.move.results[0].poses.every((p) => p.defender.hips.forward === entry.defender.hips.forward)).toBe(
      true
    );
  }
);
it('preserves travel and time for a second heading without changing the source', () => {
  const snapshot = structuredClone(source);
  const reverse = runningApproach(source, { ...candidateEntry, facing: 180 }, 'defender');
  expect(reverse.keys[0].value.facing).toBe(180);
  expect(reverse.keys.at(-1)?.seconds).toBe(0.47);
  expect(reverse.keys.at(-1)?.value.hips.forward).toBeCloseTo(
    2 * candidateEntry.hips.forward - (approach.keys.at(-1)?.value.hips.forward ?? 0)
  );
  expect(source).toEqual(snapshot);
});
it('refuses height changes rather than moving the support plane', () => {
  expect(() => runningApproach(source, { ...candidateEntry, hips: { ...candidateEntry.hips, up: 1 } })).toThrow();
});
