import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { markImpact, markReady, addKey, removeKey, retime } from '../tools/moves/editorTimeline';

function fixture() {
  const parsed = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!parsed.ok) throw new Error(parsed.problems.join('\n'));
  return parsed.move;
}
test('retiming changes only seconds, not named grips, held poses, size overrides or other outcomes', () => {
  const m = fixture(),
    hit = m.results[0],
    p = hit.poses[1],
    next = retime(m, hit.id, p.id, 0.045);
  expect(next.results[0].poses[1]).toEqual({ ...p, seconds: 0.045 });
  expect(next.results[0].contacts).toBe(hit.contacts);
  expect(next.results[0].impact).toBe(hit.impact);
  expect(next.results[0].heldPose).toBe(hit.heldPose);
  expect(next.sizeOverrides).toBe(m.sizeOverrides);
  expect(next.results.slice(1)).toEqual(m.results.slice(1));
  expect(readMove(next).ok).toBe(true);
});
test('the zero key is fixed, and a key takes every later key with it', () => {
  const m = fixture(),
    r = m.results[0],
    p = r.poses[1],
    last = r.poses[r.poses.length - 1];
  expect(retime(m, r.id, r.poses[0].id, 0.5)).toBe(m);
  expect(retime(m, r.id, p.id, NaN)).toBe(m);
  expect(retime(m, r.id, p.id, -10).results[0].poses[1].seconds).toBeGreaterThan(0);
  const longer = retime(m, r.id, p.id, p.seconds + 1).results[0].poses;
  longer.forEach((k, n) => expect(k.seconds).toBeCloseTo(r.poses[n].seconds + (n ? 1 : 0), 3));
  expect(retime(m, r.id, p.id, 90).results[0].poses.at(-1)?.seconds).toBe(30);
  expect(retime(m, r.id, last.id, 90).results[0].poses.at(-1)?.seconds).toBe(30);
});
test('selecting an impact retains the sound and is independent of timing', () => {
  const m = fixture(),
    r = m.results[0],
    key = r.poses[1].id,
    n = markImpact(m, r.id, key);
  expect(n.results[0].impact).toEqual({ pose: key, sound: r.impact?.sound });
  expect(n.results[0].poses).toBe(r.poses);
  expect(markImpact(n, r.id, key)).toBe(n);
  expect(markImpact(n, r.id, 'missing')).toBe(n);
});
test('without an existing impact, a miss gets a whoosh and a block gets a hit; a full timeline refuses another step', () => {
  const m = fixture(),
    miss = m.results.find((r) => r.id === 'miss'),
    blocked = m.results.find((r) => r.id === 'blocked');
  if (!miss || !blocked) throw new Error('fixture needs miss and blocked');
  expect(markImpact(m, 'miss', miss.poses[1].id).results.find((r) => r.id === 'miss')?.impact).toEqual({
    pose: miss.poses[1].id,
    sound: 'whoosh',
  });
  const guarded = structuredClone(m);
  const block = guarded.results.find((r) => r.id === 'blocked');
  if (!block) throw new Error('fixture needs blocked');
  block.impact = null;
  expect(markImpact(guarded, 'blocked', block.poses[1].id).results.find((r) => r.id === 'blocked')?.impact).toEqual({
    pose: block.poses[1].id,
    sound: 'hit',
  });

  const full = fixture();
  const hit = full.results[0];
  hit.poses[hit.poses.length - 1].seconds = 30;
  expect(() => addKey(full, hit.id, 30)).toThrow(/No room/);
  const ready = markReady(m);
  expect(markReady(ready)).toBe(ready);
});

test('Ready uses the game reader and a later edit becomes a draft', () => {
  const m = fixture();
  const ready = markReady(m);
  expect(ready.status).toBe('ready');
  expect(markReady(ready)).toBe(ready);
  const r = ready.results[0];
  expect(retime(ready, r.id, r.poses[1].id, 0.02).status).toBe('draft');
  expect(ready.status).toBe('ready');
});

test.each(['empty', 'hit-only'])('Ready refuses an incomplete %s Draft', (kind) => {
  const m = fixture();
  const read = readMove({
    ...m,
    status: 'draft',
    results: kind === 'empty' ? [] : m.results.filter((r) => r.id === 'hit'),
    sizeOverrides: kind === 'empty' ? [] : m.sizeOverrides.filter((o) => o.result === 'hit'),
  });
  if (!read.ok) throw Error(read.problems.join('\n'));
  expect(read.move.status).toBe('draft');
  expect(() => markReady(read.move)).toThrow(/a ready move needs/);
});
test('a step can be deleted from the body slam, but not the start or the impact', () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/legacy-grapple-ready.json', 'utf8')));
  if (!read.ok) throw new Error(read.problems.join('\n'));
  const m = read.move,
    r = m.results[0];
  expect(() => removeKey(m, r.id, r.poses[0].id)).toThrow(/starts/);
  expect(() => removeKey(m, r.id, r.impact?.pose ?? '')).toThrow(/impact/);
  const next = removeKey(m, r.id, 'turn');
  expect(next.results[0].poses.map((p) => p.id)).toEqual(r.poses.filter((p) => p.id !== 'turn').map((p) => p.id));
  expect(readMove(next).ok).toBe(true);
});

test('a step can be added to the body slam and stays sound', () => {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/legacy-grapple-ready.json', 'utf8')));
  if (!read.ok) throw new Error(read.problems.join('\n'));
  const { move, key } = addKey(read.move, 'hit', 1.8);
  const poses = move.results[0].poses;
  expect(poses.find((p) => p.id === key)?.seconds).toBe(1.8);
  // Posed partway, not copied from a neighbour, so nothing jumps when a step appears.
  const [before, added, after] = [-1, 0, 1].map((n) => poses[poses.findIndex((p) => p.id === key) + n]);
  const [low, high] = [before.defender.hips.up, after.defender.hips.up].sort((a, b) => a - b);
  expect(added.defender.hips.up).toBeGreaterThanOrEqual(low);
  expect(added.defender.hips.up).toBeLessThanOrEqual(high);
  expect(poses.map((p) => p.seconds)).toEqual(poses.map((p) => p.seconds).sort((a, b) => a - b));
  expect(readMove(move).ok).toBe(true);
  expect(addKey(move, 'hit', 1.8).move.results[0].poses).toHaveLength(poses.length + 1);
});
