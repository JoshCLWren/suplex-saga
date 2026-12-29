import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { markImpact, markReady, retime } from '../tools/moves/editorTimeline';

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
test('the zero key is fixed, interior keys cannot cross and the final duration can change', () => {
  const m = fixture(),
    r = m.results[0],
    p = r.poses[1],
    last = r.poses[r.poses.length - 1];
  expect(retime(m, r.id, r.poses[0].id, 0.5)).toBe(m);
  expect(retime(m, r.id, p.id, NaN)).toBe(m);
  expect(retime(m, r.id, p.id, -10).results[0].poses[1].seconds).toBeGreaterThan(0);
  expect(retime(m, r.id, p.id, 90).results[0].poses[1].seconds).toBeLessThan(r.poses[2].seconds);
  expect(retime(m, r.id, last.id, 90).results[0].poses.at(-1)?.seconds).toBe(30);
});
test('retime moves a key before a next pose whose seconds round up in floating point', () => {
  const m = fixture(),
    r = m.results[0];
  const poses = r.poses.map((p, i) => ({ ...p, seconds: i >= 3 ? p.seconds + 2 : p.seconds }));
  poses[2] = { ...poses[2], seconds: 2.007 };
  m.results[0] = { ...r, poses };
  const next = retime(m, r.id, poses[1].id, 1.5);
  expect(next.results[0].poses[1].seconds).toBe(1.5);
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
test('Ready uses the game reader and a later edit becomes a draft', () => {
  const m = fixture();
  expect(() => markReady({ ...m, results: [] })).toThrow(/ready move needs/);
  const ready = markReady(m);
  expect(ready.status).toBe('ready');
  const r = ready.results[0];
  expect(retime(ready, r.id, r.poses[1].id, 0.02).status).toBe('draft');
  expect(ready.status).toBe('ready');
});
