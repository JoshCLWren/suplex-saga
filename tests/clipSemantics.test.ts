import { describe, expect, it } from 'vitest';
import german from '../moves/german_suplex.json';
import { readMove } from '../src/data/moveFile/check';
import { retainAuthoredHit } from '../tools/moves/clipSemantics';

const data = readMove(german);
if (!data.ok) throw new Error(data.problems.join('\n'));
const hit = data.move.results[0];

describe('re-extraction of named move metadata', () => {
  it('retains the bridge pin, impact, named waist grips and their actual spans', () => {
    const output = retainAuthoredHit(hit, { ...hit, contacts: [], impact: null });
    expect(output.contacts).toEqual(hit.contacts);
    expect(output.contacts.map((c) => c.id)).toContain('bridge_pin');
    expect(output.contacts.map((c) => c.id)).toContain('first_landing');
    expect(output.impact).toEqual(hit.impact);
    expect(output.heldPose).toEqual('bridge');
    expect(output.poses).toBe(hit.poses);
  });
  it('refuses to erase a named moment or silently rebind a contact endpoint', () => {
    for (const id of ['bridge_last', hit.contacts[0].fromPose]) {
      expect(() => retainAuthoredHit(hit, { ...hit, poses: hit.poses.filter((p) => p.id !== id) })).toThrow(id);
    }
  });
  it('keeps a newly measured named contact without duplicating previously preserved ones', () => {
    const added = { ...hit.contacts[0], id: 'other_support' };
    expect(retainAuthoredHit(hit, { ...hit, contacts: [...hit.contacts, added] }).contacts).toEqual([
      ...hit.contacts,
      added,
    ]);
  });
});
