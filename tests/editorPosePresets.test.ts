import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { length, sub, turn } from '../src/data/moveFile/vec';
import { poseAt } from '../src/scenes/three/fromFile/pose';
import { rig } from './support/rig';
import { applyPreset, PRESETS } from '../tools/moves/editorPosePresets';

function fixture() {
  const r = readMove(JSON.parse(readFileSync('tests/fixtures/body_slam.json', 'utf8')));
  if (!r.ok) throw Error(r.problems.join('\n'));
  return r.move;
}
test.each(PRESETS)('%s uses straight posed limbs and only changes selected man', (preset) => {
  const doc = fixture(),
    r = doc.results[0],
    p = r.poses[1];
  const men = { attacker: rig(0.85), defender: rig(1.15) };
  const before = structuredClone(doc);
  const edit = applyPreset(doc, r, p.seconds, men, ['small', 'huge'], false, 'defender', preset);
  const selected = edit.move.results[0].poses[1];
  expect(doc).toEqual(before);
  expect(selected.attacker).toEqual(p.attacker);
  expect(selected.defender).not.toEqual(p.defender);
  expect(selected.defender.pitch).toBe(preset === 'Standing' ? 0 : preset === 'Face up' ? 270 : 90);
  expect(selected.defender.leftHand.shape).toBe('open');
  expect(selected.defender.leftHand.target.kind).toBe('space');
  expect(edit.move.status).toBe('draft');
  const pair = { attacker: selected.attacker, defender: selected.defender };
  poseAt(men, () => ({ from: pair, to: pair, share: 0 }), 0, doc.category);
  const man = men.defender;
  const chest = turn(man.turned('spine_03'), [1, 0, 0]);
  expect(chest[1]).toBeCloseTo(preset === 'Face up' ? 1 : preset === 'Face down' ? -1 : 0, 3);
  for (const s of ['l', 'r']) {
    for (const [a, b, c] of [
      ['upperarm_', 'lowerarm_', 'hand_'],
      ['thigh_', 'calf_', 'foot_'],
    ]) {
      const reach = length(sub(man.at(a + s), man.at(c + s)));
      expect(reach / (man.span(a + s, b + s) + man.span(b + s, c + s))).toBeGreaterThan(0.97);
    }
    if (preset === 'Standing') expect(man.at('foot_' + s)[1]).toBeCloseTo(man.stood('foot_' + s)[1], 2);
    else expect(man.at('pelvis')[1]).toBeGreaterThan(0.05);
  }
});
test('Standing keeps planted feet where they are', () => {
  const doc = fixture();
  const r = doc.results[0];
  const p = r.poses.find((pose) => pose.id === 'impact');
  if (!p) throw Error('no impact pose');
  const men = { attacker: rig(0.85), defender: rig(1.15) };
  const edit = applyPreset(doc, r, p.seconds, men, ['small', 'huge'], false, 'attacker', 'Standing');
  const after = edit.move.results[0].poses.find((pose) => pose.id === 'impact');
  if (!after) throw Error('no impact pose after');
  for (const foot of ['leftFoot', 'rightFoot'] as const) {
    expect(after.attacker[foot].target).toEqual(p.attacker[foot].target);
    expect(after.attacker[foot].slides).toBe(p.attacker[foot].slides);
  }
});

test.each(PRESETS)('%s keeps every result of the body slam valid', (preset) => {
  const doc = fixture();
  const men = { attacker: rig(0.85), defender: rig(1.15) };
  for (const r of doc.results) {
    for (const who of ['attacker', 'defender'] as const) {
      for (const p of r.poses) {
        const edit = applyPreset(doc, r, p.seconds, men, ['small', 'huge'], false, who, preset);
        const checked = readMove(edit.move);
        if (!checked.ok) throw Error(`${r.id} ${who} ${p.id} ${preset}: ${checked.problems.join('\n')}`);
      }
    }
  }
});

test('pairing-only preset at intermediate time inserts one step and changes only selected override', () => {
  const doc = fixture(),
    r = doc.results[0],
    time = (r.poses[0].seconds + r.poses[1].seconds) / 2;
  const men = { attacker: rig(), defender: rig() };
  const edit = applyPreset(doc, r, time, men, ['small', 'huge'], true, 'attacker', 'Face up');
  const next = edit.move.results[0];
  expect(next.poses.length).toBe(r.poses.length + 1);
  const row = edit.move.sizeOverrides.find(
    (o) => o.pose === edit.key && o.who === 'attacker' && o.attackerSize === 'small' && o.defenderSize === 'huge'
  );
  expect(row?.man.pitch).toBe(270);
  expect(doc.results[0].poses).toEqual(r.poses);
  expect(next.contacts).toEqual(r.contacts);
});
