import { ROLES } from '../../src/data/moveFile/body';
import type { Move, Result } from '../../src/data/moveFile/move';
import { WEAPON_CATALOG } from '../../src/data/weapons';

export type Prop = Result['props'][number];
export type PropAngle = Prop['angles'][number];
export const PROP_HANDS: readonly Prop['hand'][] = ['left', 'right', 'both'];

/** Existing game item IDs and the schema's chair example; retain IDs authored in the file.
 * The shared prop renderer uses a generic direction marker when an item has no model. */
export function propItems(doc: Move): { id: string; name: string }[] {
  const seen = new Map(Object.values(WEAPON_CATALOG).map((item) => [item.id, item.name]));
  seen.set('chair', 'Chair (move-file example)');
  for (const r of doc.results)
    for (const p of r.props) if (!seen.has(p.item)) seen.set(p.item, p.item + ' (existing file item)');
  return [...seen].map(([id, name]) => ({ id, name }));
}

function resultFor(doc: Move, outcome: string): Result {
  const result = doc.results.find((r) => r.id === outcome);
  if (!result?.poses.length) throw Error('Choose an outcome with named poses first.');
  return result;
}
function existingIndex(result: Result, index: number) {
  if (!Number.isInteger(index) || index < 0 || index >= result.props.length)
    throw Error('That prop no longer exists. Select a prop again.');
}
export function propPoseIds(result: Result, fromPose: string, toPose: string): string[] {
  const start = result.poses.findIndex((p) => p.id === fromPose),
    end = result.poses.findIndex((p) => p.id === toPose);
  if (start < 0 || end < start) return [];
  return result.poses.slice(start, end + 1).map((p) => p.id);
}
function validate(doc: Move, result: Result, index: number | undefined, prop: Prop) {
  if (!/^[a-z][a-z0-9_]*$/.test(prop.id))
    throw Error('Use a prop ID starting with a lowercase letter, then lowercase letters, digits or underscores.');
  if (result.props.some((other, i) => i !== index && other.id === prop.id))
    throw Error('This outcome already has a prop called ' + prop.id + '.');
  if (!/^[a-z][a-z0-9_]*$/.test(prop.item) || !propItems(doc).some((item) => item.id === prop.item))
    throw Error('Choose an existing item.');
  if (!ROLES.includes(prop.who) || !PROP_HANDS.includes(prop.hand)) throw Error('Choose a valid holder and hand.');
  const ids = propPoseIds(result, prop.fromPose, prop.toPose);
  if (!ids.length) throw Error('Start and end must name poses in this outcome, with end at or after start.');
  const unique = new Set<string>();
  for (const angle of prop.angles) {
    if (!ids.includes(angle.id)) throw Error('Angle ' + angle.id + ' must be inside the prop span.');
    if (unique.has(angle.id)) throw Error('Only one angle is allowed at ' + angle.id + '.');
    unique.add(angle.id);
    if (!Object.values(angle.points).every((n) => Number.isFinite(n) && n >= -8 && n <= 8))
      throw Error('Angle directions must be finite components from −8 to 8.');
  }
}
function propKey(p: Prop) {
  const angles = p.angles.map((a) => [a.id, a.points.forward, a.points.up, a.points.right]);
  return JSON.stringify([p.id, p.item, p.who, p.hand, p.fromPose, p.toPose, angles]);
}
function update(doc: Move, r: Result, props: Prop[]): Move {
  return { ...doc, status: 'draft', results: doc.results.map((v) => (v === r ? { ...r, props } : v)) };
}
/** A pose is not moved or regripped by editing the held object's descriptive span. */
export function saveProp(doc: Move, outcome: string, index: number | undefined, prop: Prop): Move {
  const r = resultFor(doc, outcome);
  if (index !== undefined) existingIndex(r, index);
  validate(doc, r, index, prop);
  if (index !== undefined && propKey(r.props[index]) === propKey(prop)) return doc;
  const props = r.props.slice();
  if (index === undefined) props.push(structuredClone(prop));
  else props[index] = structuredClone(prop);
  return update(doc, r, props);
}
export function deleteProp(doc: Move, outcome: string, index: number): Move {
  const r = resultFor(doc, outcome);
  existingIndex(r, index);
  return update(
    doc,
    r,
    r.props.filter((_, i) => i !== index)
  );
}
export function newProp(result: Result, key: string): Prop {
  let n = 1;
  while (result.props.some((p) => p.id === 'prop_' + n)) n++;
  const at = result.poses.find((p) => p.id === key) ?? result.poses[0];
  if (!at) throw Error('Choose an outcome with named poses first.');
  return {
    id: 'prop_' + n,
    item: 'folding_chair',
    who: 'attacker',
    hand: 'right',
    fromPose: at.id,
    toPose: at.id,
    angles: [],
  };
}
