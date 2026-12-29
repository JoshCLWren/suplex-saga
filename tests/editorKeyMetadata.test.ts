import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { editKeyMetadata, keyEases } from '../tools/moves/editorKeyMetadata';
import { readEditableMove } from '../tools/moves/editorDraftRead';
import fixture from './fixtures/body_slam.json';

function withReferences() {
  const read = readMove(structuredClone(fixture));
  if (!read.ok) throw Error(read.problems.join('\n'));
  const doc = read.move,
    result = doc.results[0];
  result.heldPose = 'apex';
  result.impact = { pose: 'apex', sound: 'slam' };
  result.contacts.push({ ...result.contacts[0], id: 'later', fromPose: 'apex', toPose: 'down' });
  result.props.push({
    id: 'test_chair',
    item: 'chair',
    who: 'attacker',
    hand: 'left',
    fromPose: 'load',
    toPose: 'apex',
    angles: [{ id: 'apex', points: { forward: 1, up: 0, right: 0 } }],
  });
  return doc;
}
test('atomic rename updates every named reference for only the chosen outcome, preserving all pose data', () => {
  const doc = withReferences();
  expect(readMove(doc).ok).toBe(true);
  doc.status = 'ready';
  const before = structuredClone(doc),
    old = doc.results[0],
    next = editKeyMetadata(doc, 'hit', 'apex', 'lift_peak', 'snap'),
    changed = next.results[0];
  expect(next.status).toBe('draft');
  expect(changed.poses).toEqual(old.poses.map((p) => (p.id === 'apex' ? { ...p, id: 'lift_peak', ease: 'snap' } : p)));
  expect(changed.impact).toEqual({ pose: 'lift_peak', sound: 'slam' });
  expect(changed.heldPose).toBe('lift_peak');
  expect(changed.contacts.map((x) => [x.fromPose, x.toPose])).toEqual(
    old.contacts.map((x) => [
      x.fromPose === 'apex' ? 'lift_peak' : x.fromPose,
      x.toPose === 'apex' ? 'lift_peak' : x.toPose,
    ])
  );
  expect(changed.props[0]).toEqual({
    ...old.props[0],
    toPose: 'lift_peak',
    angles: [{ ...old.props[0].angles[0], id: 'lift_peak' }],
  });
  expect(next.sizeOverrides).toEqual(doc.sizeOverrides.map((o) => ({ ...o, pose: 'lift_peak' })));
  expect(next.results[1]).toBe(doc.results[1]);
  expect(next.results[2]).toBe(doc.results[2]);
  expect(doc).toEqual(before);
  expect(readMove(next).ok).toBe(true);
});
test('same key names in other outcomes are independent; valid no-op and easing changes are safe', () => {
  const doc = withReferences();
  expect(keyEases).toEqual(['smooth', 'steady', 'speed_up', 'slow_down', 'snap']);
  expect(editKeyMetadata(doc, 'hit', 'stand', 'stand', 'smooth')).toBe(doc);
  const changed = editKeyMetadata(doc, 'hit', 'stand', 'opening', 'smooth');
  expect(changed.results.slice(1).map((r) => r.poses[0].id)).toEqual(['stand', 'stand']);
  expect(changed.results[0].poses[0].id).toBe('opening');
  const easing = editKeyMetadata(doc, 'hit', 'apex', 'apex', 'steady');
  expect(easing.results[0]).toEqual({
    ...doc.results[0],
    poses: doc.results[0].poses.map((p) => (p.id === 'apex' ? { ...p, ease: 'steady' } : p)),
  });
});
test('invalid names/easing and duplicate/missing keys fail; navigable rule-invalid drafts remain editable', () => {
  const doc = withReferences();
  expect(() => editKeyMetadata(doc, 'hit', 'apex', 'Bad Name', 'smooth')).toThrow(/lowercase/);
  expect(() => editKeyMetadata(doc, 'hit', 'apex', 'lift', 'smooth')).toThrow(/already has/);
  expect(() => editKeyMetadata(doc, 'hit', 'apex', 'fine', 'bogus')).toThrow(/allowed easing/);
  expect(() => editKeyMetadata(doc, 'hit', 'absent', 'fine', 'smooth')).toThrow(/Select/);
  const invalid = { ...doc, rules: { ...doc.rules, foe: [] } };
  const edited = editKeyMetadata(invalid, 'hit', 'apex', 'new_apex', 'smooth');
  expect(readEditableMove(edited).ok).toBe(true);
  expect(readMove(edited).ok).toBe(false);
  expect(readMove({ ...edited, status: 'ready' }).ok).toBe(false);
});
