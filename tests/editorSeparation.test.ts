import { expect, test } from 'vitest';
import raw from '../moves/body_slam.json';
import { readMove } from '../src/data/moveFile/check';
import { bodySeparation, segmentClosestPoints, type Capsule } from '../src/data/moveFile/clipping';
import { commitWithSeparation, separatedPose, separationTarget } from '../tools/moves/editorSeparation';
import { manFor } from '../src/data/moveFile/plants';
import type { Size } from '../src/data/moveFile/sample';
import { momentAt } from '../src/data/moveFile/sample';
import { bodyCapsules } from '../src/scenes/three/fromFile/capsules';
import { sizeOf } from '../src/scenes/three/fromFile/parts';
import { poseAt } from '../src/scenes/three/fromFile/pose';
import { applyPreset } from '../tools/moves/editorPosePresets';
import { rig } from './support/rig';
import { markReady } from '../tools/moves/editorTimeline';
import { editExistingRules } from '../tools/moves/editorExistingRules';
import { newContact, saveContact } from '../tools/moves/editorContacts';
import { metadataPanelCommit } from '../tools/moves/editorPanelCommits';

const capsule = (who: Capsule['who'], part: Capsule['part'], start: Capsule['start'], radius = 0.2): Capsule => ({
  who,
  part,
  start,
  end: start,
  radius,
});

test('closest points on facing segments meet in the middle', () => {
  const points = segmentClosestPoints([0, 0, 0], [0, 2, 0], [0.3, 0.5, 0], [0.3, 1.5, 0]);
  expect(points.a[0]).toBeCloseTo(0);
  expect(points.b[0]).toBeCloseTo(0.3);
  expect(points.a[1]).toBeCloseTo(points.b[1]);
});

test('a point defender capsule still separates from a segment attacker without NaN', () => {
  const attackerChest: Capsule = {
    who: 'attacker',
    part: 'chest',
    start: [0, 1.2, 0],
    end: [0, 1.6, 0],
    radius: 0.2,
  };
  const sunk = bodySeparation([attackerChest, capsule('defender', 'chest', [0.3, 1.4, 0])]);
  expect(sunk?.depthMetres).toBeCloseTo(0.1);
  expect(sunk?.delta[0]).toBeCloseTo(0.1);
  expect(sunk?.delta[1]).toBe(0);
  expect(sunk?.delta[2]).toBe(0);
});

test('crossing solid capsules still nudge the defender instead of being skipped', () => {
  const attacker: Capsule = {
    who: 'attacker',
    part: 'chest',
    start: [0, 1.4, -0.2],
    end: [0, 1.4, 0.2],
    radius: 0.15,
  };
  const defender: Capsule = {
    who: 'defender',
    part: 'chest',
    start: [-0.2, 1.4, 0],
    end: [0.2, 1.4, 0],
    radius: 0.15,
  };
  const sunk = bodySeparation([attacker, defender]);
  expect(sunk?.depthMetres).toBeCloseTo(0.3);
  expect(sunk?.delta[1]).toBe(0);
  expect(Math.hypot(sunk?.delta[0] ?? 0, sunk?.delta[2] ?? 0)).toBeGreaterThan(0);

  const checked = readMove(structuredClone(raw));
  if (!checked.ok) throw new Error(checked.problems.join(','));
  const move = checked.move;
  const pose = move.results[0].poses[0];
  const capsulesAt = (candidate: typeof move): Capsule[] => {
    const { hips } = candidate.results[0].poses[0].defender;
    return [
      attacker,
      { ...defender, start: [hips.forward - 0.2, 1.4, hips.right], end: [hips.forward + 0.2, 1.4, hips.right] },
    ];
  };
  const separated = separatedPose(move, move.results[0].id, pose.id, ['medium', 'medium'], 1, capsulesAt);
  expect(bodySeparation(capsulesAt(separated))).toBeNull();
});

test('sideways torso sink yields a sideways nudge; stacks and grips are left alone', () => {
  const attackerChest = capsule('attacker', 'chest', [0, 1.4, 0]);
  // Defender chest 0.30 m away with 0.20 m radii: 0.10 m of sink, running sideways.
  const sunk = bodySeparation([attackerChest, capsule('defender', 'chest', [0.3, 1.4, 0])]);
  expect(sunk?.depthMetres).toBeCloseTo(0.1);
  expect(sunk?.delta[0]).toBeCloseTo(0.1);
  expect(sunk?.delta[1]).toBe(0);
  // Same sink, but stacked vertically (a carry): not an accident, leave it.
  expect(bodySeparation([attackerChest, capsule('defender', 'chest', [0, 1.7, 0])])).toBeNull();
  // A gripping hand inside the other man's chest is the pose working, not sinking.
  expect(bodySeparation([attackerChest, capsule('defender', 'left_hand', [0.3, 1.4, 0], 0.04)])).toBeNull();
  // Touching within tolerance needs nothing.
  expect(bodySeparation([attackerChest, capsule('defender', 'belly', [0.39, 1.4, 0])])).toBeNull();
});

test('separatedPose moves only the defender hips of the edited key, grips and feet kept', () => {
  const checked = readMove(raw);
  if (!checked.ok) throw new Error(checked.problems.join(','));
  const move = checked.move;
  const pose = move.results[0].poses[0];
  pose.defender.hips.forward = 0.3;
  const beforeDefender = structuredClone(pose.defender);
  const capsulesAt = (candidate: typeof move): Capsule[] => {
    const defender = candidate.results[0].poses[0].defender;
    return [
      capsule('attacker', 'chest', [0, 1.4, 0]),
      capsule('defender', 'chest', [defender.hips.forward, 1.4, defender.hips.right]),
    ];
  };
  const separated = separatedPose(move, move.results[0].id, pose.id, ['medium', 'medium'], 1, capsulesAt);
  const after = separated.results[0].poses[0];
  expect(after.defender.hips.forward).toBeCloseTo(0.4);
  expect(after.defender.leftHand).toEqual(beforeDefender.leftHand);
  expect(after.defender.rightFoot).toEqual(beforeDefender.rightFoot);
  expect(after.attacker).toEqual(move.results[0].poses[0].attacker);
  // Already apart: the same move comes back, no gratuitous copies or churn.
  expect(separatedPose(separated, move.results[0].id, pose.id, ['medium', 'medium'], 1, capsulesAt)).toBe(separated);
});

test('pair-only separation writes an override for the chosen pairing and leaves other pairings untouched', () => {
  const checked = readMove(raw);
  if (!checked.ok) throw new Error(checked.problems.join(','));
  const move = checked.move;
  const result = move.results[0];
  const pose = result.poses[0];
  pose.defender.hips.forward = 0.3;
  const capsulesAt = (candidate: typeof move): Capsule[] => {
    const defender = manFor(candidate, result, pose, 'defender', 'huge', 'small');
    return [
      capsule('attacker', 'chest', [0, 1.4, 0]),
      capsule('defender', 'chest', [defender.hips.forward, 1.4, defender.hips.right]),
    ];
  };
  const separated = separatedPose(move, result.id, pose.id, ['huge', 'small'], 1, capsulesAt, true);
  const separatedPoseResult = separated.results[0].poses[0];
  // The shared base pose must stay untouched so the other size pairings do not move.
  expect(separatedPoseResult.defender.hips.forward).toBeCloseTo(0.3);
  expect(manFor(separated, result, separatedPoseResult, 'defender', 'medium', 'medium').hips.forward).toBeCloseTo(0.3);
  expect(separated.sizeOverrides).toHaveLength(1);
  expect(separated.sizeOverrides[0]).toMatchObject({
    result: result.id,
    pose: pose.id,
    who: 'defender',
    attackerSize: 'huge',
    defenderSize: 'small',
  });
  expect(manFor(separated, result, separatedPoseResult, 'defender', 'huge', 'small').hips.forward).toBeCloseTo(0.4);
});

test('unchecked separation nudges a stale defender override so the chosen pairing separates', () => {
  const checked = readMove(raw);
  if (!checked.ok) throw new Error(checked.problems.join(','));
  const move = checked.move;
  const result = move.results[0];
  const pose = result.poses[0];
  pose.defender.hips.forward = 0;
  // A previous Pair-only edit left this pairing 0.10 m inside the attacker's chest.
  move.sizeOverrides.push({
    result: result.id,
    pose: pose.id,
    who: 'defender',
    attackerSize: 'huge',
    defenderSize: 'small',
    man: { ...structuredClone(pose.defender), hips: { ...pose.defender.hips, forward: 0.3 } },
  });
  const capsulesAt = (candidate: typeof move): Capsule[] => {
    const current = candidate.results[0].poses[0];
    const defender = manFor(candidate, result, current, 'defender', 'huge', 'small');
    return [
      capsule('attacker', 'chest', [0, 1.4, 0]),
      capsule('defender', 'chest', [defender.hips.forward, 1.4, defender.hips.right]),
    ];
  };
  const separated = separatedPose(move, result.id, pose.id, ['huge', 'small'], 1, capsulesAt, false);
  const after = separated.results[0].poses[0];
  // Unchecked separation nudges the shared base and the chosen pairing's override together,
  // so the stale override no longer keeps the chosen pairing sunk.
  expect(after.defender.hips.forward).toBeCloseTo(0.1);
  const defenderOverrides = separated.sizeOverrides.filter((o) => o.pose === pose.id && o.who === 'defender');
  expect(defenderOverrides).toHaveLength(1);
  expect(defenderOverrides[0].man.hips.forward).toBeCloseTo(0.4);
  expect(manFor(separated, result, after, 'defender', 'huge', 'small').hips.forward).toBeCloseTo(0.4);
  expect(bodySeparation(capsulesAt(separated))).toBeNull();
});

test('timeline and metadata commits keep the authored pose; only pose edits nudge it', () => {
  const checked = readMove(raw);
  if (!checked.ok) throw new Error(checked.problems.join(','));
  const move = checked.move;
  const pose = move.results[0].poses[0];
  pose.defender.hips.forward = 0.3;
  const capsulesAt = (candidate: typeof move): Capsule[] => {
    const defender = candidate.results[0].poses[0].defender;
    return [
      capsule('attacker', 'chest', [0, 1.4, 0]),
      capsule('defender', 'chest', [defender.hips.forward, 1.4, defender.hips.right]),
    ];
  };
  const separate = (candidate: typeof move) =>
    separatedPose(candidate, move.results[0].id, pose.id, ['medium', 'medium'], 1, capsulesAt);

  const ready = markReady(move);
  const metadata = commitWithSeparation(ready, 'timeline', separate);
  expect(metadata).toBe(ready);
  expect(metadata.results[0].poses[0].defender.hips.forward).toBeCloseTo(0.3);
  expect(metadata.status).toBe('ready');

  const nudged = commitWithSeparation(move, 'pose', separate);
  expect(nudged).not.toBe(move);
  expect(nudged.results[0].poses[0].defender.hips.forward).toBeCloseTo(0.4);
});

test('rules and contact metadata edits never nudge the authored pose through the metadata commit', () => {
  const checked = readMove(raw);
  if (!checked.ok) throw new Error(checked.problems.join(','));
  const move = checked.move;
  const result = move.results[0];
  const pose = result.poses[0];
  pose.defender.hips.forward = 0.3;
  const capsulesAt = (candidate: typeof move): Capsule[] => {
    const defender = candidate.results[0].poses[0].defender;
    return [
      capsule('attacker', 'chest', [0, 1.4, 0]),
      capsule('defender', 'chest', [defender.hips.forward, 1.4, defender.hips.right]),
    ];
  };
  const separate = (candidate: typeof move) =>
    separatedPose(candidate, result.id, pose.id, ['medium', 'medium'], 1, capsulesAt);
  const meta = (next: typeof move) => commitWithSeparation(next, 'timeline', separate);

  // A real rules edit (name/rules) and a real contact span edit both yield a new document whose
  // only difference is metadata; the commit must return it untouched rather than nudge the hips.
  const rules = editExistingRules(move, {
    name: 'Body Slam (renamed)',
    category: move.category,
    rules: { ...move.rules, power: move.rules.power + 1 },
  }).move;
  expect(rules).not.toBe(move);
  const committedRules = meta(rules);
  expect(committedRules).toBe(rules);
  expect(committedRules.results[0].poses[0].defender.hips.forward).toBeCloseTo(0.3);

  const contact = saveContact(move, result.id, undefined, {
    ...newContact(result, pose.id),
    toPose: result.poses[1]?.id ?? pose.id,
  });
  expect(contact).not.toBe(move);
  const committedContact = meta(contact);
  expect(committedContact).toBe(contact);
  expect(committedContact.results[0].poses[0].defender.hips.forward).toBeCloseTo(0.3);

  // The same sinking pose is still nudged by an actual pose edit (the pose commit path).
  const nudged = commitWithSeparation(contact, 'pose', separate);
  expect(nudged.results[0].poses[0].defender.hips.forward).toBeCloseTo(0.4);

  // The panel actions route metadata edits (rules/contacts/props) to the non-separating commit.
  const calls: string[] = [];
  const wired = metadataPanelCommit({
    current: () => move,
    commit: () => calls.push('pose'),
    commitMetadata: (next) => calls.push('metadata:' + next.name),
    report: () => {},
  });
  wired.commit(rules);
  expect(calls).toEqual(['metadata:' + rules.name]);
});

test('a quick pose preset at a scrubbed non-key time separates the newly inserted key', () => {
  const checked = readMove(raw);
  if (!checked.ok) throw new Error(checked.problems.join(','));
  const move = checked.move;
  const result = move.results[0];
  const men = { attacker: rig(0.85), defender: rig(1.15) };
  const scrubbed = 0.656742;
  const sizes: [Size, Size] = ['medium', 'medium'];
  const applied = applyPreset(move, result, scrubbed, men, sizes, false, 'defender', 'Standing');
  expect(applied.key).toBe('step_1');
  expect(applied.seconds).toBe(0.657);

  // The playhead stays at the scrubbed time, so an old playhead-only lookup misses the rounded new key.
  expect(separationTarget(applied.move, result.id, undefined, scrubbed)).toBeUndefined();
  // The preset commit passes the key it actually inserted.
  const target = separationTarget(applied.move, result.id, applied.key, scrubbed);
  expect(target).toBe(applied.key);

  const spread = (sizeOf(men.attacker) + sizeOf(men.defender)) / 2;
  const capsulesAt = (candidate: typeof move): Capsule[] => {
    const r = candidate.results.find((x) => x.id === result.id);
    const p = r?.poses.find((x) => x.id === applied.key);
    if (!r || !p) return [];
    poseAt(
      men,
      (t) => momentAt(candidate, r, t, sizes[0], sizes[1]),
      p.seconds,
      candidate.category,
      r.poses.find((x) => x.id === r.impact?.pose)?.seconds
    );
    return [...bodyCapsules('attacker', men.attacker), ...bodyCapsules('defender', men.defender)];
  };
  expect(bodySeparation(capsulesAt(applied.move))).not.toBeNull();
  if (!target) throw new Error('no separation target');
  const separated = separatedPose(applied.move, result.id, target, sizes, spread, capsulesAt);
  expect(bodySeparation(capsulesAt(separated))).toBeNull();
  const before = applied.move.results[0].poses.find((p) => p.id === applied.key);
  const after = separated.results[0].poses.find((p) => p.id === applied.key);
  expect(after?.attacker).toEqual(before?.attacker);
  expect(after?.defender.hips).not.toEqual(before?.defender.hips);
});

test('unchecked separation keeps the preset defender overrides for the other pairings and nudges them too', () => {
  const checked = readMove(raw);
  if (!checked.ok) throw new Error(checked.problems.join(','));
  const move = checked.move;
  const result = move.results[0];
  const men = { attacker: rig(0.85), defender: rig(1.15) };
  const scrubbed = 0.656742;
  const sizes: [Size, Size] = ['medium', 'medium'];
  const applied = applyPreset(move, result, scrubbed, men, sizes, false, 'defender', 'Standing');
  const key = applied.key;
  const defenderOverrides = (doc: typeof move) =>
    doc.sizeOverrides.filter((o) => o.result === result.id && o.pose === key && o.who === 'defender');
  const before = defenderOverrides(applied.move);
  // The unchecked preset writes rig-adapted overrides for the other size pairings.
  expect(before.length).toBe(8);

  const spread = (sizeOf(men.attacker) + sizeOf(men.defender)) / 2;
  const capsulesAt = (candidate: typeof move): Capsule[] => {
    const r = candidate.results.find((x) => x.id === result.id);
    const p = r?.poses.find((x) => x.id === key);
    if (!r || !p) return [];
    poseAt(
      men,
      (t) => momentAt(candidate, r, t, sizes[0], sizes[1]),
      p.seconds,
      candidate.category,
      r.poses.find((x) => x.id === r.impact?.pose)?.seconds
    );
    return [...bodyCapsules('attacker', men.attacker), ...bodyCapsules('defender', men.defender)];
  };
  expect(bodySeparation(capsulesAt(applied.move))).not.toBeNull();
  const separated = separatedPose(applied.move, result.id, key, sizes, spread, capsulesAt);
  expect(bodySeparation(capsulesAt(separated))).toBeNull();

  const after = defenderOverrides(separated);
  expect(after).toHaveLength(before.length);
  const baseBefore = applied.move.results[0].poses.find((p) => p.id === key)?.defender;
  const baseAfter = separated.results[0].poses.find((p) => p.id === key)?.defender;
  const deltaForward = (baseAfter?.hips.forward ?? NaN) - (baseBefore?.hips.forward ?? NaN);
  expect(Math.abs(deltaForward)).toBeGreaterThan(1e-6);
  for (const entry of after) {
    const prior = before.find((o) => o.attackerSize === entry.attackerSize && o.defenderSize === entry.defenderSize);
    expect(prior).toBeDefined();
    expect(entry.man.hips.forward - (prior?.man.hips.forward ?? NaN)).toBeCloseTo(deltaForward);
  }
});
