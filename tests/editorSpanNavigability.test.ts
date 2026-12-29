import { expect, test } from 'vitest';
import fixture from './fixtures/body_slam.json';
import { readMove } from '../src/data/moveFile/check';
import type { Move } from '../src/data/moveFile/move';
import { historySafe, navigable, readEditableMove } from '../tools/moves/editorDraftRead';
import { applyDetail } from '../tools/moves/editorHandPose';

function example(): Move {
  const parsed = readMove(fixture);
  if (!parsed.ok) throw new Error(parsed.problems.join('\n'));
  const doc = structuredClone(parsed.move);
  doc.status = 'draft';
  const hit = doc.results[0];
  const [, from, middle, to] = hit.poses;
  hit.contacts = [
    {
      id: 'shared',
      hold: 'grip',
      who: 'attacker',
      part: 'left_hand',
      against: { kind: 'mat' },
      fromPose: from.id,
      toPose: to.id,
    },
  ];
  hit.props = [
    {
      id: 'shared',
      item: 'chair',
      who: 'attacker',
      hand: 'left',
      fromPose: from.id,
      toPose: to.id,
      angles: [{ id: middle.id, points: { forward: 1, up: 0, right: 0 } }],
    },
  ];
  if (!readMove(doc).ok) throw new Error('Expected valid span fixture');
  return doc;
}

function refuses(doc: Move, problem: string) {
  const strict = readMove(doc);
  expect(strict.ok).toBe(false);
  if (!strict.ok) expect(strict.problems.join('\n')).toContain(problem);
  expect(navigable(doc)).toBe(false);
  expect(historySafe(doc)).toBe(false);
  expect(readEditableMove(doc).ok).toBe(false);
  expect(() =>
    applyDetail(
      doc,
      {
        result: doc.results[0].id,
        pose: doc.results[0].poses[0].id,
        who: 'attacker',
        handle: 'hips',
        sizes: ['medium', 'medium'],
        pairingOnly: false,
      },
      { kind: 'head', nod: 12, turn: 5 }
    )
  ).toThrow();
}

test('duplicate contact and prop identities are unsafe, not merely broken move rules', () => {
  const contact = example();
  contact.results[0].contacts.push({ ...contact.results[0].contacts[0], part: 'right_hand' });
  refuses(contact, 'two contacts are called "shared"');
  const prop = example();
  prop.results[0].props.push({ ...prop.results[0].props[0], hand: 'right' });
  refuses(prop, 'two props are called "shared"');
});

test('prop angles need unique, existing keys within their own inclusive span', () => {
  const duplicate = example();
  const p = duplicate.results[0].props[0];
  p.angles.push({ ...p.angles[0], points: { forward: 0, up: 1, right: 0 } });
  refuses(duplicate, 'two angles for pose');
  for (const place of ['ghost', 'before', 'after']) {
    const d = example();
    const r = d.results[0];
    r.props[0].angles[0].id =
      place === 'ghost' ? 'ghost' : place === 'before' ? r.poses[0].id : r.poses[r.poses.length - 1].id;
    refuses(d, 'is not between fromPose and toPose');
  }
});

test('dangling and reversed spans remain unsafe for both kinds', () => {
  const kinds: readonly ('contacts' | 'props')[] = ['contacts', 'props'];
  for (const kind of kinds) {
    const reversed = example();
    const span = reversed.results[0][kind][0];
    [span.fromPose, span.toPose] = [span.toPose, span.fromPose];
    refuses(reversed, 'comes before fromPose');
    const missing = example();
    missing.results[0][kind][0].toPose = 'ghost';
    refuses(missing, 'there is no pose called "ghost"');
  }
});

test('contact and prop namespaces are separate, shared endpoints and rules still editable', () => {
  const doc = example();
  const hit = doc.results[0];
  const p = hit.props[0];
  p.angles = [
    { id: p.fromPose, points: { forward: 1, up: 0, right: 0 } },
    { id: p.toPose, points: { forward: 0, up: 1, right: 0 } },
  ];
  hit.props.push({ ...structuredClone(p), id: 'another' });
  hit.props.push({ ...structuredClone(p), id: 'one_step', toPose: p.fromPose, angles: [p.angles[0]] });
  expect(readMove(doc).ok).toBe(true);
  expect(navigable(doc)).toBe(true);
  doc.category = 'diving';
  expect(readMove(doc).ok).toBe(false);
  expect(navigable(doc)).toBe(true);
  expect(historySafe(doc)).toBe(true);
  expect(readEditableMove(doc).ok).toBe(true);
});
