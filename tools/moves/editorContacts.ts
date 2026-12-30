import { BODY_POINTS, RING_PARTS, ROLES } from '../../src/data/moveFile/body';
import type { Move, Result } from '../../src/data/moveFile/move';

export type Contact = Result['contacts'][number];
export const CONTACT_HOLDS: readonly Contact['hold'][] = ['grip', 'press', 'support'];

function resultFor(doc: Move, outcome: string): Result {
  const result = doc.results.find((r) => r.id === outcome);
  if (!result || !result.poses.length) throw Error('Choose an outcome with named poses first.');
  return result;
}

function validate(result: Result, contact: Contact, index: number | undefined) {
  if (!/^[a-z][a-z0-9_]*$/.test(contact.id))
    throw Error('Use a contact ID starting with a lowercase letter, then lowercase letters, digits or underscores.');
  if (result.contacts.some((other, i) => i !== index && other.id === contact.id))
    throw Error('This outcome already has a contact called ' + contact.id + '.');
  if (!ROLES.includes(contact.who) || !BODY_POINTS.includes(contact.part) || !CONTACT_HOLDS.includes(contact.hold))
    throw Error('Choose a valid actor, body part and contact type.');
  const from = result.poses.findIndex((p) => p.id === contact.fromPose);
  const to = result.poses.findIndex((p) => p.id === contact.toPose);
  if (from < 0 || to < 0) throw Error('Both endpoints must name poses in this outcome.');
  if (to < from) throw Error('The end pose must not come before the start pose.');
  const target = contact.against;
  if (target.kind !== 'mat') {
    if (target.kind === 'body' && (!ROLES.includes(target.who) || !BODY_POINTS.includes(target.part)))
      throw Error('Choose a valid body target.');
    if (target.kind === 'ring' && !RING_PARTS.includes(target.part)) throw Error('Choose a valid ring target.');
    if (!Object.values(target.offset).every((n) => Number.isFinite(n) && n >= -8 && n <= 8))
      throw Error('Offsets must be finite metres from −8 to 8.');
  }
}

function contactKey(c: Contact) {
  const t = c.against;
  return JSON.stringify([
    c.id,
    c.hold,
    c.who,
    c.part,
    c.fromPose,
    c.toPose,
    t.kind,
    t.kind === 'body' ? t.who : null,
    t.kind === 'mat' ? null : [t.part, t.offset.forward, t.offset.up, t.offset.right],
  ]);
}

function update(doc: Move, result: Result, contacts: Contact[]): Move {
  return { ...doc, status: 'draft', results: doc.results.map((r) => (r === result ? { ...r, contacts } : r)) };
}

function existingIndex(result: Result, index: number) {
  if (!Number.isInteger(index) || index < 0 || index >= result.contacts.length)
    throw Error('That contact no longer exists. Select a contact again.');
}

/** Adds or edits one authored interval, without moving any limbs or changing their sticky targets. */
export function saveContact(doc: Move, outcome: string, index: number | undefined, contact: Contact): Move {
  const result = resultFor(doc, outcome);
  if (index !== undefined) existingIndex(result, index);
  validate(result, contact, index);
  if (index !== undefined && contactKey(result.contacts[index]) === contactKey(contact)) return doc;
  const next = result.contacts.slice();
  if (index === undefined) next.push(structuredClone(contact));
  else next[index] = structuredClone(contact);
  return update(doc, result, next);
}

export function deleteContact(doc: Move, outcome: string, index: number): Move {
  const result = resultFor(doc, outcome);
  existingIndex(result, index);
  return update(
    doc,
    result,
    result.contacts.filter((_, i) => i !== index)
  );
}

export function newContact(result: Result, at: string): Contact {
  let n = 1;
  while (result.contacts.some((c) => c.id === 'contact_' + n)) n++;
  const pose = result.poses.find((p) => p.id === at) ?? result.poses[0];
  if (!pose) throw Error('Choose an outcome with named poses first.');
  return {
    id: 'contact_' + n,
    hold: 'support',
    who: 'attacker',
    part: 'left_foot',
    against: { kind: 'mat' },
    fromPose: pose.id,
    toPose: pose.id,
  };
}
