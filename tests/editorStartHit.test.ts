import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import type { Move } from '../src/data/moveFile/move';
import { startHit, needsHit } from '../tools/moves/editorStartHit';
import { readEditableMove } from '../tools/moves/editorDraftRead';
import { addKey, markImpact, markReady } from '../tools/moves/editorTimeline';
import { exportMove } from '../tools/moves/editorEdit';

function example(): Move {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error(read.problems.join('\n'));
  return structuredClone(read.move);
}

function empty(id: string, category: Move['category'], foe: Move['rules']['foe']): Move {
  const move = example();
  return {
    ...move,
    id,
    name: 'Empty ' + id,
    category,
    rules: { ...move.rules, foe },
    status: 'draft',
    results: [],
    sizeOverrides: [],
  };
}

test('start an existing draft with exactly one named source pose, not a copied move or invented hit', () => {
  const target = empty('roll_up_probe', 'behind', ['turned_away']);
  const source = example();
  const hit = source.results.find((r) => r.id === 'hit');
  if (!hit) throw Error('Missing example hit');
  const selected = hit.poses[1];
  // Existing pair correction follows the chosen pose only, with the new local key ID.
  source.sizeOverrides.push({
    result: 'hit',
    pose: selected.id,
    who: 'attacker',
    attackerSize: 'small',
    defenderSize: 'huge',
    man: { ...structuredClone(selected.attacker), hips: { ...selected.attacker.hips, up: 0.91 } },
  });
  const originalSource = structuredClone(source);
  const originalTarget = structuredClone(target);
  expect(needsHit(target)).toBe(true);
  const started = startHit(target, source, selected.id);
  const next = started.move,
    pose = next.results[0].poses[0];
  expect(next).toMatchObject({ ...originalTarget, results: [{ id: 'hit' }], sizeOverrides: expect.any(Array) });
  expect(next.results).toHaveLength(1);
  expect(next.results[0].poses).toHaveLength(1);
  expect(pose).toEqual({ ...selected, id: 'start', seconds: 0, ease: 'steady' });
  expect(next.results[0]).toMatchObject({ impact: null, heldPose: null, contacts: [], props: [] });
  expect(next.sizeOverrides).toEqual(
    source.sizeOverrides
      .filter((o) => o.result === 'hit' && o.pose === selected.id)
      .map((o) => ({ ...o, pose: 'start' }))
  );
  expect(started.warnings.join(' ')).toContain('a hit needs an impact');
  expect(needsHit(next)).toBe(false);
  expect(readEditableMove(next).ok).toBe(true);
  expect(readMove(next).ok).toBe(false);
  expect(() => markReady(next)).toThrow(/a hit needs an impact/);
  expect(() => exportMove(next)).toThrow(/a hit needs an impact/);
  expect(() => startHit(next, source, selected.id)).toThrow(/never replaced/);
  expect(() => startHit(target, source, 'missing')).toThrow(/Choose a source pose/);
  expect(target).toEqual(originalTarget);
  expect(source).toEqual(originalSource);
  expect(pose.attacker).not.toBe(selected.attacker);
});

test('a newly seeded hit can be extended and validated without fabricating other outcomes', () => {
  const target = empty('forearm_probe', 'strike', ['standing']),
    source = example();
  const hit = source.results.find((r) => r.id === 'hit');
  if (!hit) throw Error('Missing example hit');
  const first = startHit(target, source, hit.poses[0].id).move;
  const added = addKey(first, 'hit', 0);
  expect(added.move.results[0].poses.map((p) => p.seconds)).toEqual([0, 0.2]);
  const impacted = markImpact(added.move, 'hit', added.key);
  expect(readMove(impacted).ok).toBe(true);
  expect(JSON.parse(exportMove(impacted))).toEqual(impacted);
  expect(() => markReady(impacted)).toThrow(/needs a "miss" result/);
});

test('cross-category start may be navigable before rules pass, and an existing secondary outcome stays intact', () => {
  const target = empty('diving_probe', 'diving', ['down']),
    source = example();
  const sourceHit = source.results.find((r) => r.id === 'hit');
  const miss = source.results.find((r) => r.id === 'miss');
  if (!sourceHit || !miss) throw Error('Missing source examples');
  target.results.push(structuredClone(miss));
  const seeded = startHit(target, source, sourceHit.poses[0].id);
  expect(seeded.move.results[0]).toEqual(miss);
  expect(seeded.move.category).toBe('diving');
  expect(seeded.move.rules).toEqual(target.rules);
  expect(seeded.warnings.join(' ')).toContain('a diving move starts');
  expect(readEditableMove(seeded.move).ok).toBe(true);
  expect(readMove(seeded.move).ok).toBe(false);
  expect(() => startHit({ ...target, status: 'ready' }, source, sourceHit.poses[0].id)).toThrow(/Only a Draft/);
});
