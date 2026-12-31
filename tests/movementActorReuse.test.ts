import { expect, test } from 'vitest';
import { completeMoves, verify } from '../tools/moves/segments/catalogue';
import { sharedPrefixes } from '../tools/moves/segments/actorReuse';
import { readMoveTree } from '../tools/moves/treeCompile';
const corpus = completeMoves();
function move(id: string) {
  const m = corpus.find((m) => m.id === id);
  if (!m) throw Error(id);
  return m;
}
test('the entire pair is too strict a reuse unit', () => {
  const forearm = sharedPrefixes(move('heavy_forearm')),
    lariat = sharedPrefixes(move('running_lariat'));
  expect(forearm.pair).toHaveLength(0);
  expect(forearm.attacker).toHaveLength(5);
  expect(lariat.pair).toHaveLength(11);
  expect(lariat.attacker).toHaveLength(25);
});
test('editing a shared attacker propagates but the independent defender stays as authored', () => {
  const m = move('heavy_forearm'),
    { tree, libraries } = verify(m, corpus);
  const base = tree.poses.find((p) => p.id === 'pose_hit_start');
  if (base?.kind !== 'pose') throw Error('Missing authored entry');
  for (const id of ['miss', 'blocked']) {
    const variation = tree.poses.find((p) => p.id === 'pose_' + id + '_start');
    if (variation?.kind !== 'inherit') throw Error('No actor reuse on ' + id);
    expect(variation.base).toBe(base.id);
    expect(variation.attacker).toBeUndefined();
    expect(variation.defender).toEqual(m.results.find((r) => r.id === id)?.poses[0].defender);
  }
  base.attacker = { ...base.attacker, head: { ...base.attacker.head, nod: 14 } };
  base.defender = { ...base.defender, head: { ...base.defender.head, nod: 31 } };
  const out = readMoveTree(tree, libraries);
  if (!out.ok) throw Error(out.problems.join('; '));
  for (const r of out.move.results) {
    expect(r.poses[0].attacker.head.nod).toBe(14);
    if (r.id !== 'hit') expect(r.poses[0].defender).toEqual(m.results.find((s) => s.id === r.id)?.poses[0].defender);
  }
});
test('hit may be listed last without changing outcomes or losing reuse', () => {
  const m = structuredClone(move('heavy_forearm'));
  m.results.reverse();
  const { tree } = verify(m, corpus);
  expect(tree.results.map((r) => r.id)).toEqual(m.results.map((r) => r.id));
  expect(tree.poses.find((p) => p.id === 'pose_miss_start')?.kind).toBe('inherit');
});
