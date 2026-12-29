import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import raw from '../moves/top_rope_splash.json';
import { momentAt } from '../src/data/moveFile/sample';
import { cornerX, worldPoint } from '../src/scenes/three/fromFile/pose';
import { mix } from '../src/data/moveFile/vec';
import { addKey } from '../tools/moves/editorTimeline';
import { applyPreset } from '../tools/moves/editorPosePresets';
import { rig } from './support/rig';
import type { Move } from '../src/data/moveFile/move';
const fixture = () => {
  const read = readMove(raw);
  if (!read.ok) throw Error(read.problems.join(','));
  return structuredClone(read.move);
};
const expectedScales = [1.6 / 1.8, 2.1 / 1.8] as const;
function close(a: readonly number[], b: readonly number[]) {
  a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 8));
}
test('inserting between corner and start preserves alternate-pair world points without an existing override', () => {
  const doc = fixture(),
    r = doc.results[0],
    t = 0.405;
  const source = momentAt(doc, r, t, 'small', 'huge');
  const added = addKey(doc, r.id, t, [1, 1]);
  const after = momentAt(added.move, added.move.results[0], t, 'small', 'huge');
  const w = (p: typeof source.from.attacker.hips) =>
    worldPoint(p, cornerX(doc.category), (expectedScales[0] + expectedScales[1]) / 2, expectedScales[0]);
  expect(source.from.attacker.hips.from).not.toEqual(source.to.attacker.hips.from);
  close(w(after.from.attacker.hips), mix(w(source.from.attacker.hips), w(source.to.attacker.hips), source.share));
});
test('global preset retains an alternate corner anchor with the alternate spread and not the visible pair', () => {
  const doc = fixture(),
    r = doc.results[0],
    p = r.poses[0];
  const original = structuredClone(p.attacker);
  original.hips = { from: 'corner', forward: 0.2, up: 1.3, right: 0.25 };
  const override: Move['sizeOverrides'][number] = {
    result: r.id,
    pose: p.id,
    who: 'attacker',
    attackerSize: 'small',
    defenderSize: 'huge',
    man: original,
  };
  doc.sizeOverrides.push(override);
  const edited = applyPreset(
    doc,
    r,
    0,
    { attacker: rig(), defender: rig() },
    ['medium', 'medium'],
    false,
    'attacker',
    'Standing'
  ).move;
  const alternate = edited.sizeOverrides.find(
    (o) =>
      o.result === r.id &&
      o.pose === p.id &&
      o.who === 'attacker' &&
      o.attackerSize === 'small' &&
      o.defenderSize === 'huge'
  );
  if (!alternate) throw Error('missing alternate');
  const w = (hips: typeof original.hips) =>
    worldPoint(hips, cornerX(doc.category), (expectedScales[0] + expectedScales[1]) / 2, expectedScales[0]);
  expect(w(alternate.man.hips)[0]).toBeCloseTo(w(original.hips)[0], 8);
  expect(w(alternate.man.hips)[2]).toBeCloseTo(w(original.hips)[2], 8);
});

test('current manually corrected classes keep actual scales; all other pairs get own insertion geometry', () => {
  const doc = fixture(),
    r = doc.results[0],
    t = 0.405;
  const actual = [1.01, 1.07] as const;
  const current = ['small', 'huge'] as const;
  const added = addKey(doc, r.id, t, actual, current);
  const sizes = ['small', 'medium', 'huge'] as const;
  const expected = { small: 1.6 / 1.8, medium: 1, huge: 2.1 / 1.8 };
  for (const a of sizes)
    for (const d of sizes) {
      const sa = a === current[0] ? actual[0] : expected[a],
        sd = d === current[1] ? actual[1] : expected[d];
      const before = momentAt(doc, r, t, a, d),
        after = momentAt(added.move, added.move.results[0], t, a, d);
      for (const who of ['attacker', 'defender'] as const) {
        const w = (p: typeof before.from.attacker.hips) =>
          worldPoint(p, cornerX(doc.category), (sa + sd) / 2, who === 'attacker' ? sa : sd);
        close(w(after.from[who].hips), mix(w(before.from[who].hips), w(before.to[who].hips), before.share));
      }
    }
});

test('quick poses retain a real corrected-class actor, use representative other classes and keep the other actor overrides', () => {
  const doc = fixture(),
    r = doc.results[0],
    p = r.poses[0];
  const men = { attacker: rig(0.95), defender: rig(1.1) };
  const sizes: ['small', 'huge'] = ['small', 'huge'];
  const other = {
    result: r.id,
    pose: p.id,
    who: 'defender',
    attackerSize: 'medium',
    defenderSize: 'small',
    man: structuredClone(p.defender),
  } satisfies Move['sizeOverrides'][number];
  doc.sizeOverrides.push(other);
  const edit = applyPreset(doc, r, 0, men, sizes, false, 'attacker', 'Standing').move;
  const result = edit.results[0],
    actual = momentAt(edit, result, 0, ...sizes).from.attacker;
  expect(actual.hips.up).toBeCloseTo(men.attacker.stood('pelvis')[1] / (men.attacker.height() / 1.8), 8);
  expect(edit.sizeOverrides).toContainEqual(other);
  const alternate = momentAt(edit, result, 0, 'huge', 'small').from.attacker;
  const spread = (2.1 / 1.8 + 1.6 / 1.8) / 2;
  const anchor = worldPoint(p.attacker.hips, cornerX(doc.category), spread, 2.1 / 1.8);
  const next = worldPoint(alternate.hips, cornerX(doc.category), spread, 2.1 / 1.8);
  expect(next[0]).toBeCloseTo(anchor[0], 8);
  expect(next[2]).toBeCloseTo(anchor[2], 8);
  // The reference rig's normalized standing pelvis is 0.95, not the currently loaded actor.
  expect(alternate.hips.up).toBeCloseTo(0.95, 8);
});
