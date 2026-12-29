import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { momentAt } from '../src/data/moveFile/sample';
import { turn } from '../src/data/moveFile/vec';
import { partAt } from '../src/scenes/three/fromFile/parts';
import { poseMen } from '../src/scenes/three/fromFile/pose';
import { propAt } from '../src/scenes/three/fromFile/propPose';
import { WEAPON_CATALOG } from '../src/data/weapons';
import { WEAPON_CATALOG as rosterWeapons } from '../src/data/roster';
import { deleteProp, newProp, propItems, propPoseIds, saveProp, type Prop } from '../tools/moves/editorProps';
import { markReady } from '../tools/moves/editorTimeline';
import { referenceSkeleton } from '../tools/moves/referenceRig';

function fixture() {
  const parsed = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!parsed.ok) throw Error(parsed.problems.join('\n'));
  return parsed.move;
}

test('one prop authoring save contains all named angles and leaves other outcomes and pose/contact data intact', () => {
  const doc = markReady(fixture()),
    r = doc.results[0],
    before = structuredClone(doc),
    [a, b, c] = r.poses;
  const item: Prop = {
    ...newProp(r, a.id),
    toPose: c.id,
    angles: [
      { id: a.id, points: { forward: 1, up: 0, right: 0 } },
      { id: c.id, points: { forward: 0, up: 1, right: 0 } },
    ],
  };
  expect(propPoseIds(r, a.id, c.id)).toEqual([a.id, b.id, c.id]);
  const added = saveProp(doc, r.id, undefined, item),
    n = added.results[0];
  expect(added.status).toBe('draft');
  expect(n.props.at(-1)).toEqual(item);
  expect(n.poses).toBe(r.poses);
  expect(n.contacts).toBe(r.contacts);
  expect(added.sizeOverrides).toBe(doc.sizeOverrides);
  expect(added.results.slice(1)).toEqual(doc.results.slice(1));
  expect(doc).toEqual(before);
  expect(readMove(added).ok).toBe(true);
  const i = n.props.length - 1;
  expect(saveProp(added, r.id, i, structuredClone(item))).toBe(added);
  const changed: Prop = {
    ...item,
    item: 'kendo_stick',
    who: 'defender',
    hand: 'both',
    angles: [{ id: b.id, points: { forward: 0, up: 0, right: 1 } }],
  };
  const edited = saveProp(added, r.id, i, changed);
  expect(edited.results[0].props.at(-1)).toEqual(changed);
  expect(deleteProp(edited, r.id, i).results[0].props).toEqual(r.props);
  expect(added.results[0].props.at(-1)).toEqual(item);
});

test('prop span rejects duplicate ids, missing or reversed keys, duplicate and out-of-range angles and ineligible new item', () => {
  const doc = fixture(),
    r = doc.results[0],
    [a, b, c] = r.poses,
    p = newProp(r, a.id);
  const angle = { id: a.id, points: { forward: 0, up: 1, right: 0 } };
  expect(() => saveProp(doc, r.id, undefined, { ...p, id: 'Bad ID' })).toThrow(/lowercase/);
  expect(() => saveProp(doc, r.id, undefined, { ...p, fromPose: b.id })).toThrow(/Start and end/);
  expect(() => saveProp(doc, r.id, undefined, { ...p, toPose: 'missing' })).toThrow(/Start and end/);
  expect(() => saveProp(doc, r.id, undefined, { ...p, item: 'invented_item' })).toThrow(/existing item/);
  function rejectProp(value: unknown, field: string) {
    const read = readMove({
      ...doc,
      results: doc.results.map((v) => (v === r ? { ...r, props: [...r.props, value] } : v)),
    });
    expect(read.ok).toBe(false);
    if (!read.ok) expect(read.problems.join('\n')).toContain('.props[' + p.id + '].' + field + ': expected one of');
  }
  rejectProp({ ...p, who: 'crowd' }, 'who');
  rejectProp({ ...p, hand: 'foot' }, 'hand');
  expect(() => saveProp(doc, 'no_such_outcome', undefined, p)).toThrow(/outcome with named poses/);
  expect(() => saveProp(doc, r.id, undefined, { ...p, angles: [{ ...angle, id: c.id }] })).toThrow(/inside/);
  expect(() => saveProp(doc, r.id, undefined, { ...p, angles: [angle, angle] })).toThrow(/Only one angle/);
  expect(() =>
    saveProp(doc, r.id, undefined, { ...p, angles: [{ ...angle, points: { forward: Infinity, up: 1, right: 0 } }] })
  ).toThrow(/finite/);
  const added = saveProp(doc, r.id, undefined, p);
  expect(() => saveProp(added, r.id, undefined, p)).toThrow(/already has/);
  expect(() => deleteProp(doc, r.id, 999)).toThrow(/no longer exists/);
});

test('existing authored marker items remain editable and the editor catalogue is the existing game catalogue', () => {
  expect(WEAPON_CATALOG).toBe(rosterWeapons);
  const doc = fixture(),
    r = doc.results[0],
    p = { ...newProp(r, r.poses[0].id), item: 'existing_marker' };
  r.props.push(p);
  expect(propItems(doc).map((v) => v.id)).toEqual(
    expect.arrayContaining([...Object.keys(WEAPON_CATALOG), 'chair', 'existing_marker'])
  );
  expect(saveProp(doc, r.id, r.props.length - 1, { ...p, hand: 'left' }).results[0].props.at(-1)?.item).toBe(p.item);
});

test('the authored endpoint angles and holder reach the existing game/editor prop sampler', () => {
  const doc = fixture(),
    r = doc.results[0],
    [first, second] = r.poses;
  const p: Prop = {
    ...newProp(r, first.id),
    toPose: second.id,
    who: 'attacker',
    hand: 'left',
    angles: [
      { id: first.id, points: { forward: 1, up: 0, right: 0 } },
      { id: second.id, points: { forward: 0, up: 0, right: 1 } },
    ],
  };
  const added = saveProp(doc, r.id, undefined, p),
    out = added.results[0],
    men = { attacker: referenceSkeleton(), defender: referenceSkeleton() };
  poseMen(men, momentAt(added, out, first.seconds, 'medium', 'medium'), added.category);
  const actual = propAt(men, out, out.props.at(-1)!, first.seconds);
  expect(actual?.grip).toEqual(partAt(men.attacker, 'left_hand', [0, 0, 0]));
  expect(actual?.points).toEqual(turn(men.attacker.turned('spine_03'), [1, 0, 0]));
  expect(propAt(men, out, out.props.at(-1)!, second.seconds + 0.01)).toBeUndefined();
});
