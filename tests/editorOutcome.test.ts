import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { editOutcome } from '../tools/moves/editorOutcome';
import { markReady, removeKey } from '../tools/moves/editorTimeline';

function move(id?: string) {
  const path = id ? 'moves/' + id + '.json' : 'tests/fixtures/legacy-grapple-ready.json';
  const read = readMove(JSON.parse(readFileSync(path, 'utf8')));
  if (!read.ok) throw Error(read.problems.join('; '));
  return read.move;
}
test('metadata edits are independent of pose geometry, spans, overrides, and other outcomes', () => {
  const file = markReady(move());
  const hit = file.results[0];
  const held = editOutcome(file, 'hit', { kind: 'held', pose: hit.poses[1].id });
  expect(held.status).toBe('draft');
  expect(held.results[0].heldPose).toBe(hit.poses[1].id);
  const sound = editOutcome(held, 'hit', { kind: 'sound', sound: 'rope' });
  const end = editOutcome(sound, 'hit', { kind: 'end', who: 'attacker', stance: 'turned_away' });
  expect(end.results[0]).toEqual({
    ...hit,
    heldPose: hit.poses[1].id,
    impact: { pose: hit.impact?.pose, sound: 'rope' },
    attackerEnds: 'turned_away',
  });
  expect(end.results[0].poses).toBe(hit.poses);
  expect(end.results[0].contacts).toBe(hit.contacts);
  expect(end.results[0].props).toBe(hit.props);
  expect(end.sizeOverrides).toBe(file.sizeOverrides);
  expect(end.results.slice(1)).toEqual(file.results.slice(1));
  expect(end.results[1]).toBe(file.results[1]);
  expect(editOutcome(end, 'hit', { kind: 'sound', sound: 'rope' })).toBe(end);
  expect(editOutcome(file, 'hit', { kind: 'held', pose: null })).toBe(file);
});
test('a held key may be cleared to allow deletion, but not set at the final or missing pose', () => {
  const file = move();
  const hit = file.results[0];
  const pose = hit.poses[1].id;
  const held = editOutcome(file, 'hit', { kind: 'held', pose });
  expect(() => removeKey(held, 'hit', pose)).toThrow(/hold or pin/);
  const cleared = editOutcome(held, 'hit', { kind: 'held', pose: null });
  expect(removeKey(cleared, 'hit', pose).results[0].poses).toHaveLength(hit.poses.length - 1);
  expect(() => editOutcome(file, 'hit', { kind: 'held', pose: hit.poses.at(-1)!.id })).toThrow(/release poses/);
  expect(() => editOutcome(file, 'hit', { kind: 'held', pose: 'missing' })).toThrow(/named pose/);
  const legacy = move('camel_clutch');
  const legacyHit = legacy.results[0];
  delete legacyHit.heldLoopFrom;
  legacyHit.poses = legacyHit.poses.filter((p) => p.id !== 'wrench_relaxed');
  expect(readMove(legacy).ok).toBe(true);
  const incomplete = editOutcome(legacy, 'hit', { kind: 'held', pose: null });
  expect(readMove(incomplete).ok).toBe(false);
  expect(() => markReady(incomplete)).toThrow(/heldPose/);
});
test('the shipped wrench loop must be cleared before clearing the held pose', () => {
  const file = move('camel_clutch');
  expect(file.results[0].heldLoopFrom).toBe('wrench_relaxed');
  expect(() => editOutcome(file, 'hit', { kind: 'held', pose: null })).toThrow(/Clear or change/);
  const noLoop = editOutcome(file, 'hit', { kind: 'heldLoopFrom', pose: null });
  expect(noLoop.results[0].heldLoopFrom).toBeUndefined();
  expect(readMove(noLoop).ok).toBe(true);
  const incomplete = editOutcome(noLoop, 'hit', { kind: 'held', pose: null });
  expect(incomplete.results[0].heldPose).toBeNull();
  expect(readMove(incomplete).ok).toBe(false);
  expect(() => markReady(incomplete)).toThrow(/heldPose/);
});
test('only miss and block may clear impact; named impacts and sound preserve their chosen values', () => {
  const file = move();
  const hit = file.results[0];
  expect(() => editOutcome(file, 'hit', { kind: 'impact', pose: null })).toThrow(/hit needs an impact/);
  expect(() => editOutcome(file, 'hit', { kind: 'impact', pose: 'missing' })).toThrow(/named pose/);
  expect(editOutcome(file, 'hit', { kind: 'impact', pose: hit.poses[1].id }).results[0].impact).toEqual({
    pose: hit.poses[1].id,
    sound: hit.impact?.sound,
  });
  for (const id of ['miss', 'blocked']) {
    const r = file.results.find((v) => v.id === id)!;
    const added = editOutcome(file, id, { kind: 'impact', pose: r.poses[1].id });
    expect(added.results.find((v) => v.id === id)?.impact?.pose).toBe(r.poses[1].id);
    const sound = editOutcome(added, id, { kind: 'sound', sound: 'whoosh' });
    expect(sound.results.find((v) => v.id === id)?.impact?.sound).toBe('whoosh');
    const cleared = editOutcome(sound, id, { kind: 'impact', pose: null });
    expect(cleared.results.find((v) => v.id === id)?.impact).toBeNull();
    expect(() => editOutcome(cleared, id, { kind: 'sound', sound: 'hit' })).toThrow(/Choose the impact pose/);
    expect(readMove(cleared).ok).toBe(true);
  }
});
