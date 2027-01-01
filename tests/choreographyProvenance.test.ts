import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { compileSectionsWithProvenance, type Section, type TimelineEntry } from '../tools/choreography/timeline';
import { materializationBudget } from '../tools/choreography/materialization';
import { resolveDefinitions } from '../tools/choreography/referenceGraph';
import { readMoveTree, readMoveTreeWithProvenance } from '../tools/moves/treeCompile';
import { moveTree, moveLibrary } from '../tools/moves/treeSpec';
import { matches } from '../src/data/moveFile/schema';

test('non-wrestling cue occurrence trace separates reusable source identity from repeated local placement', () => {
  type Cue = { dancer: number; ribbon: 'held' | 'released' };
  const poses: { id: string; value: Cue }[] = [{ id: 'ready', value: { dancer: 0, ribbon: 'held' } }];
  const budget = materializationBudget({ definitions: 3, entries: 10, keys: 6 });
  const pose = resolveDefinitions(poses, 'cues', 4, (row) => row.value, budget);
  const sections: Section<'count'>[] = [
    { id: 'phrase', timeline: [{ kind: 'key', id: 'mark', seconds: 1, ease: 'count', pose: 'ready' }] },
    { id: 'nested', timeline: [{ kind: 'segment', ref: 'phrase', prefix: 'turn', offset: 2 }] },
  ];
  const compile = compileSectionsWithProvenance(
    sections,
    pose,
    { maxDepth: 4, maxKeys: 10, minSeconds: 0, maxSeconds: 20 },
    budget
  );
  const timeline: TimelineEntry<'count'>[] = [
    { kind: 'segment', ref: 'nested', prefix: 'a', offset: 3 },
    { kind: 'segment', ref: 'nested', prefix: 'b', offset: 5 },
  ];
  const resolved = compile(timeline);
  expect(resolved.map((k) => [k.id, k.seconds, k.origin.key, k.origin.seconds, k.origin.pose])).toEqual([
    ['a_turn_mark', 6, 'mark', 1, 'ready'],
    ['b_turn_mark', 8, 'mark', 1, 'ready'],
  ]);
  expect(resolved[0].origin.path).toEqual([
    { kind: 'section', container: null, ordinal: 0, reference: 'nested', offset: 3, prefix: 'a' },
    { kind: 'section', container: 'nested', ordinal: 0, reference: 'phrase', offset: 2, prefix: 'turn' },
    { kind: 'key', container: 'phrase', ordinal: 0, id: 'mark' },
  ]);
  expect(resolved[1].origin.path[0].ordinal).toBe(1);
  expect(budget.counts()).toEqual({ definitions: 3, entries: 4, keys: 4 });
  resolved[0].payload.dancer = 45;
  expect(resolved[1].payload.dancer).toBe(0);
  expect(compile(timeline)[0].payload.dancer).toBe(0);
  expect(() => compile(timeline)).toThrow(/materialization: keys budget exceeds 6/);
});

function fixtures() {
  const load = (name: string): unknown => JSON.parse(readFileSync(name, 'utf8'));
  const tree = load('move-trees/examples/camel_clutch.tree.json');
  const lib = load('move-trees/examples/camel_clutch.library.json');
  if (!matches(moveTree, tree) || !matches(moveLibrary, lib)) throw Error('fixture');
  return { tree, lib };
}

test('existing exact move compilation has a detached provenance sidecar identifying atomic owner and inclusion path', () => {
  const { tree, lib } = fixtures();
  const result = readMoveTreeWithProvenance(tree, [lib]);
  if (!result.ok) throw Error(result.problems.join('; '));
  expect(readMoveTree(tree, [lib])).toEqual({ ok: true, move: result.move });
  expect(result.move).toEqual(JSON.parse(readFileSync('moves/camel_clutch.json', 'utf8')));
  const hit = result.provenance.results.find((r) => r.id === 'hit')!;
  expect(hit.keys[0].origin.path).toEqual([
    { kind: 'section', container: null, ordinal: 0, reference: 'clutch_entry', offset: 0 },
    { kind: 'section', container: 'clutch_entry', ordinal: 0, reference: 'clutch_start', offset: 0 },
    { kind: 'key', container: 'clutch_start', ordinal: 0, id: 'ready' },
  ]);
  const hold = hit.keys.find((k) => k.id === 'hold')!;
  const owner = (field: string) => hold.owners.attacker.find((x) => x.field === field)?.definition;
  expect(owner('hips')).toBe('hit_tableau');
  expect(owner('chest')).toBe('hit_tableau');
  expect(owner('leftHand')).toBe('hit_tableau');
  expect(owner('head')).toBe('clutch_ready');
  expect(hold.owners.defender.find((x) => x.field === 'chest')?.definition).toBe('hit_hold');
  expect(result.provenance.definitions.find((x) => x.kind === 'pose' && x.id === 'clutch_ready')?.source).toEqual({
    kind: 'library',
    index: 0,
  });
  expect(result.provenance.definitions.find((x) => x.kind === 'pose' && x.id === 'hit_hold')?.source).toEqual({
    kind: 'tree',
  });
  expect(result.provenance.work).toEqual({ definitions: 12, entries: 14, keys: 16 });
  expect(readMoveTreeWithProvenance(tree, [lib])).toEqual(result);
});

test('whole compilation budget accounts for both graphs, unused libraries, and all outcomes', () => {
  const { tree, lib } = fixtures();
  const pass = { definitions: 12, entries: 14, keys: 16 };
  expect(readMoveTreeWithProvenance(tree, [lib], pass).ok).toBe(true);
  for (const dimension of ['definitions', 'entries', 'keys'] as const) {
    const limits = { ...pass, [dimension]: pass[dimension] - 1 };
    expect(readMoveTreeWithProvenance(tree, [lib], limits)).toMatchObject({
      ok: false,
      problems: [expect.stringContaining('materialization: ' + dimension + ' budget exceeds')],
    });
  }
  lib.segments.push({ id: 'unused', timeline: [{ kind: 'segment', ref: 'clutch_entry' }] });
  expect(readMoveTreeWithProvenance(tree, [lib], { ...pass, definitions: 13, keys: 18 })).toMatchObject({
    ok: false,
    problems: [expect.stringContaining('materialization: entries budget exceeds')],
  });
  expect(readMoveTreeWithProvenance(tree, [lib], { ...pass, definitions: 13, entries: 15 })).toMatchObject({
    ok: false,
    problems: [expect.stringContaining('materialization: keys budget exceeds')],
  });
  expect(readMoveTreeWithProvenance(tree, [lib], { definitions: 13, entries: 15, keys: 18 }).ok).toBe(true);
  expect(readMoveTreeWithProvenance(tree, [lib], { ...pass, keys: NaN })).toMatchObject({
    ok: false,
    problems: ['materialization: invalid keys limit.'],
  });
});
