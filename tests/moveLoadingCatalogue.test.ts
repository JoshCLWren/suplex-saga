import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { MoveCatalogue, matchFiles, matchSpec, matchStance, resultOf } from '../src/data/moveFile/catalogue';
import { MoveImports, replaceStored } from '../src/data/moveFile/imports';
import { findMove, getMove } from '../src/data/moves';
import fixture from './fixtures/body_slam.json';

const checked = readMove({ ...fixture, status: 'ready' });
if (!checked.ok) throw Error(checked.problems.join('\n'));
const ready = checked.move;
const draft = { ...ready, status: 'draft' as const };

test('every file ending maps to the game stance and every match outcome reads its own result', () => {
  expect((['standing', 'turned_away', 'down', 'on_top_rope'] as const).map(matchStance)).toEqual([
    'up',
    'back',
    'down',
    'top',
  ]);
  expect(resultOf(ready, 'land')?.id).toBe('hit');
  expect(resultOf(ready, 'block')?.id).toBe('blocked');
  expect(resultOf(ready, 'dodge')?.id).toBe('miss');
  expect(resultOf({ ...ready, results: ready.results.filter((r) => r.id !== 'miss') }, 'dodge')).toBeUndefined();
});

test('match rules and ending come from the hit, with an up fallback when a draft has no hit yet', () => {
  const spec = matchSpec(ready);
  expect(spec.id).toBe(ready.id);
  expect(spec.group).toBe(ready.category);
  expect(spec.keys).toEqual([]);
  expect(spec.rules.leaves).toBe(matchStance(ready.results.find((r) => r.id === 'hit')!.defenderEnds));
  expect(spec.rules.power).toBe(ready.rules.power);
  expect(spec.rules.foe).toEqual(ready.rules.foe.map(matchStance));
  expect(matchSpec({ ...ready, results: ready.results.filter((r) => r.id !== 'hit') }).rules.leaves).toBe('up');
});

test('malformed props, outcomes and size overrides are named instead of loaded', () => {
  const problems = (value: unknown) => {
    const read = readMove(value);
    return read.ok ? [] : read.problems;
  };
  const withProps = structuredClone(ready);
  const hit = withProps.results.find((r) => r.id === 'hit')!;
  const [first, second, , fourth] = hit.poses;
  const prop = {
    item: 'chair',
    who: 'attacker' as const,
    hand: 'left' as const,
    fromPose: second.id,
    toPose: fourth.id,
  };
  hit.props.push(
    {
      ...prop,
      id: 'swing',
      angles: [
        { id: first.id, points: { forward: 1, up: 0, right: 0 } },
        { id: second.id, points: { forward: 1, up: 0, right: 0 } },
        { id: second.id, points: { forward: 0, up: 1, right: 0 } },
      ],
    },
    { ...prop, id: 'swing', angles: [] },
    { ...prop, id: 'missing_start', fromPose: 'ghost', angles: [] }
  );
  const found = problems(withProps).join('\n');
  expect(found).toContain('two props are called "swing"');
  expect(found).toContain('there is no pose called "ghost"');
  expect(found).toContain('two angles for pose "' + second.id + '"');
  expect(found).toContain('angle pose "' + first.id + '" is not between');

  const inconsistent = structuredClone(ready);
  const base = inconsistent.results.find((r) => r.id === 'hit')!;
  inconsistent.results = [base, base];
  inconsistent.rules.foe = [];
  const override = {
    result: 'hit' as const,
    pose: base.poses[0].id,
    who: 'attacker' as const,
    attackerSize: 'small' as const,
    defenderSize: 'huge' as const,
    man: base.poses[0].attacker,
  };
  inconsistent.sizeOverrides.push({ ...override, pose: 'ghost' }, override, override);
  const issues = problems(inconsistent).join('\n');
  expect(issues).toContain('results: "hit" appears twice');
  expect(issues).toContain('rules.foe: name at least one');
  expect(issues).toContain('sizeOverrides: result "hit" has no pose "ghost"');
  expect(issues).toContain('appears twice');
});

test('a bad file, wrong name or invalid update never displaces a valid loaded move', () => {
  const catalogue = new MoveCatalogue();
  expect(catalogue.put(ready, 'body_slam.json').ok).toBe(true);
  expect(catalogue.put({ ...ready, results: [] }, 'body_slam.json').ok).toBe(false);
  expect(catalogue.put({ ...ready, status: 'draft' }, 'other_name.json').ok).toBe(false);
  expect(catalogue.get(ready.id)).toEqual(ready);
  expect(catalogue.ready()).toEqual([ready]);
  catalogue.put({ ...ready, id: 'second_move', name: 'Second' });
  expect([...catalogue.all()].map((m) => m.id)).toEqual([ready.id, 'second_move']);
  expect(catalogue.ready().map((m) => m.id)).toEqual([ready.id, 'second_move']);
  catalogue.remove('second_move');
  expect(catalogue.get('second_move')).toBeUndefined();
});

test('bundled and imported moves only hide a Ready move while preparing an explicit draft replacement', () => {
  const catalogue = new MoveCatalogue();
  const book = new MoveImports(catalogue);
  expect(book.bundle('body_slam.json', { ...ready, results: [] }).ok).toBe(false);
  expect(catalogue.get(ready.id)).toBeUndefined();
  expect(book.bundle('body_slam.json', ready).ok).toBe(true);

  const incomingReady = book.prepare({ ...ready, name: 'Newer ready' });
  if (!incomingReady.ok) throw Error('Expected a valid ready file');
  expect(incomingReady.hides).toBeUndefined();

  const incomingDraft = book.prepare({ ...draft, name: 'Owner draft' });
  if (!incomingDraft.ok) throw Error('Expected a valid draft');
  expect(incomingDraft.hides).toEqual(ready);
  expect(book.accept(incomingDraft.move).ok).toBe(true);
  expect(catalogue.ready()).toEqual([]);
  expect(book.remove(ready.id)?.restored).toEqual(ready);
  expect(catalogue.ready()).toEqual([ready]);
});

test('saved import rewrites keep unreadable, malformed and unrelated rows intact', () => {
  const unreadable = { id: ready.id, status: 'ready', results: [] };
  const other = { ...ready, id: 'other_move' };
  const rows = ['keep', 7, null, unreadable, other, ready];
  expect(replaceStored(rows, ready.id)).toEqual(['keep', 7, null, unreadable, other]);
  expect(replaceStored(rows, ready.id, [ready])).toEqual(['keep', 7, null, unreadable, other, ready]);
  const newer = { ...ready, name: 'Newer ready' };
  expect(replaceStored(rows, ready.id, [ready, newer])).toEqual(['keep', 7, null, unreadable, other, ready, newer]);
});

test('ready file moves are selectable in matches by name and id, and removal restores the built-in move', () => {
  const builtInPower = getMove('Snap Suplex').rules.power;
  const local = readMove({ ...fixture, status: 'ready', id: 'owner_slam', name: 'Owner Slam' });
  if (!local.ok) throw Error(local.problems.join('\n'));
  expect(findMove('Owner Slam')).toBeUndefined();
  expect(matchFiles.put(local.move, 'owner_slam.json').ok).toBe(true);
  try {
    expect(findMove('Owner Slam')?.id).toBe('owner_slam');
    expect(findMove('owner_slam')?.name).toBe('Owner Slam');
    expect(getMove('Owner Slam').id).toBe('owner_slam');

    const shadow = readMove({
      ...fixture,
      status: 'ready',
      id: 'snap_suplex',
      name: 'Snap Suplex',
      rules: { ...ready.rules, power: 9 },
    });
    if (!shadow.ok) throw Error(shadow.problems.join('\n'));
    expect(matchFiles.put(shadow.move, 'snap_suplex.json').ok).toBe(true);
    expect(getMove('Snap Suplex').rules.power).toBe(9);
    expect(getMove('Snap Suplex').id).toBe('snap_suplex');
  } finally {
    matchFiles.remove('owner_slam');
    matchFiles.remove('snap_suplex');
  }
  expect(findMove('Owner Slam')).toBeUndefined();
  expect(getMove('Snap Suplex').rules.power).toBe(builtInPower);
});
