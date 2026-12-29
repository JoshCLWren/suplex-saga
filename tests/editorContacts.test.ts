import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { deleteContact, newContact, saveContact, type Contact } from '../tools/moves/editorContacts';
import { markReady } from '../tools/moves/editorTimeline';

function fixture() {
  const read = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!read.ok) throw Error(read.problems.join('\n'));
  return read.move;
}

test('contacts may be created, changed and removed in one selected outcome without touching posed anchors', () => {
  const move = markReady(fixture()),
    hit = move.results.find((r) => r.id === 'hit')!;
  const before = structuredClone(move),
    from = hit.poses[0].id,
    to = hit.poses[1].id;
  const contact: Contact = {
    ...newContact(hit, from),
    toPose: to,
    who: 'defender',
    part: 'right_hand',
    hold: 'grip',
    against: { kind: 'body', who: 'attacker', part: 'left_knee', offset: { forward: 0.05, up: 0.1, right: -0.02 } },
  };
  const added = saveContact(move, hit.id, undefined, contact),
    r = added.results.find((r) => r.id === hit.id)!;
  expect(added.status).toBe('draft');
  expect(r.contacts.at(-1)).toEqual(contact);
  expect(r.poses).toBe(hit.poses);
  expect(r.props).toBe(hit.props);
  expect(added.sizeOverrides).toBe(move.sizeOverrides);
  expect(added.results.filter((r) => r.id !== hit.id)).toEqual(move.results.filter((r) => r.id !== hit.id));
  expect(move).toEqual(before);
  expect(readMove(added).ok).toBe(true);
  // Identical contact edits are a no-op; real updates create a new immutable draft.
  expect(saveContact(added, hit.id, r.contacts.length - 1, structuredClone(contact))).toBe(added);
  const ring: Contact = {
    ...contact,
    id: 'rope_support',
    hold: 'support',
    against: { kind: 'ring', part: 'near_top_rope', offset: { forward: 0, up: 0.01, right: 0 } },
  };
  const changed = saveContact(added, r.id, r.contacts.length - 1, ring);
  expect(changed.results.find((r) => r.id === hit.id)?.contacts.at(-1)).toEqual(ring);
  expect(r.contacts.at(-1)).toEqual(contact);
  const mat: Contact = { ...ring, against: { kind: 'mat' }, hold: 'press' };
  const onMat = saveContact(changed, r.id, r.contacts.length - 1, mat);
  expect(readMove(onMat).ok).toBe(true);
  const removed = deleteContact(onMat, r.id, r.contacts.length - 1);
  expect(removed.results.find((r) => r.id === hit.id)?.contacts).toEqual(hit.contacts);
});

test('invalid IDs, duplicate IDs, dangling endpoints, reversed spans and invalid offsets never change the file', () => {
  const move = fixture(),
    r = move.results[0],
    contact = newContact(r, r.poses[0].id),
    before = structuredClone(move);
  expect(() => saveContact(move, r.id, undefined, { ...contact, id: 'Not a contact' })).toThrow(/lowercase/);
  // Invalid strings arrive through file input, not the typed authoring API.
  function rejectContact(value: unknown, field: string) {
    const read = readMove({
      ...move,
      results: move.results.map((v) => (v === r ? { ...r, contacts: [...r.contacts, value] } : v)),
    });
    expect(read.ok).toBe(false);
    if (!read.ok)
      expect(read.problems.join('\n')).toContain('.contacts[' + contact.id + '].' + field + ': expected one of');
  }
  rejectContact({ ...contact, part: 'tail' }, 'part');
  rejectContact({ ...contact, who: 'crowd' }, 'who');
  rejectContact(
    { ...contact, against: { kind: 'body', who: 'attacker', part: 'tail', offset: { forward: 0, up: 0, right: 0 } } },
    'against.part'
  );
  expect(() => saveContact(move, 'no_such_outcome', undefined, contact)).toThrow(/outcome with named poses/);
  expect(() => saveContact(move, r.id, undefined, { ...contact, fromPose: 'ghost' })).toThrow(/endpoints/);
  expect(() => saveContact(move, r.id, undefined, { ...contact, fromPose: r.poses[1].id })).toThrow(/before/);
  expect(() =>
    saveContact(move, r.id, undefined, {
      ...contact,
      against: { kind: 'ring', part: 'apron', offset: { forward: Infinity, up: 0, right: 0 } },
    })
  ).toThrow(/finite/);
  expect(() =>
    saveContact(move, r.id, undefined, {
      ...contact,
      against: { kind: 'body', who: 'attacker', part: 'head', offset: { forward: 8.1, up: 0, right: 0 } },
    })
  ).toThrow(/Offsets/);
  const added = saveContact(move, r.id, undefined, contact);
  expect(() => saveContact(added, r.id, undefined, contact)).toThrow(/already has/);
  expect(() => deleteContact(move, r.id, 999)).toThrow(/no longer exists/);
  expect(move).toEqual(before);
});
