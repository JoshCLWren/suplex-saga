import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import type { Move } from '../src/data/moveFile/move';
import fixture from './fixtures/body_slam.json';

function example(): Move {
  const read = readMove(fixture);
  if (!read.ok) throw Error(read.problems.join('\n'));
  return structuredClone(read.move);
}
const lastPose = (move: Move) => {
  const pose = move.results[0].poses.at(-1);
  if (!pose) throw Error('Expected a final pose in the fixture');
  return pose;
};
const problems = (value: unknown) => {
  const read = readMove(value);
  if (read.ok) throw Error('Expected the checker to reject this move');
  return read.problems.join('\n');
};

test('pose timelines name distinct steps, start at zero and give a hit an impact', () => {
  const duplicate = example();
  duplicate.results[0].poses[1].id = duplicate.results[0].poses[0].id;
  expect(problems(duplicate)).toContain(`two poses are called "${duplicate.results[0].poses[0].id}"`);

  const late = example();
  late.results[0].poses[0].seconds = 0.1;
  expect(problems(late)).toContain('the first pose must be at 0 seconds');

  const noImpact = example();
  noImpact.results[0].impact = null;
  expect(problems(noImpact)).toContain('a hit needs an impact');

  const ghostImpact = example();
  ghostImpact.results[0].impact = { pose: 'ghost', sound: 'hit' };
  expect(problems(ghostImpact)).toContain('there is no pose called "ghost"');
});

test('held poses, contacts and props must name real steps in forward order', () => {
  const ghostHeld = example();
  ghostHeld.results[0].heldPose = 'ghost';
  expect(problems(ghostHeld)).toContain('there is no pose called "ghost"');

  const lastHeld = example();
  lastHeld.results[0].heldPose = lastPose(lastHeld).id;
  expect(problems(lastHeld)).toContain('add the release poses after the held pose');

  const dangling = example();
  dangling.results[0].contacts.push({
    id: 'dangling_contact',
    hold: 'grip',
    who: 'attacker',
    part: 'left_hand',
    against: { kind: 'mat' },
    fromPose: 'ghost',
    toPose: lastPose(dangling).id,
  });
  expect(problems(dangling)).toContain('there is no pose called "ghost"');

  const reversed = example();
  const [first, last] = [reversed.results[0].poses[0], lastPose(reversed)];
  reversed.results[0].props.push({
    id: 'backwards',
    item: 'chair',
    who: 'attacker',
    hand: 'left',
    fromPose: last.id,
    toPose: first.id,
    angles: [],
  });
  expect(problems(reversed)).toContain('comes before fromPose');
});

test('the category, opponent positions and mat limits agree with the first pose', () => {
  const toprope = example();
  toprope.category = 'toprope';
  expect(problems(toprope)).toContain('category "toprope" and foe "on_top_rope" go together.');

  const topFoe = example();
  topFoe.rules.foe = ['on_top_rope'];
  expect(problems(topFoe)).toContain('category "toprope" and foe "on_top_rope" go together.');

  const repeatedFoe = example();
  repeatedFoe.rules.foe.push(repeatedFoe.rules.foe[0]);
  expect(problems(repeatedFoe)).toContain(`rules.foe: "${repeatedFoe.rules.foe[0]}" appears twice`);

  const underMat = example();
  underMat.results[0].poses[0].attacker.leftHand.target = {
    kind: 'space',
    from: 'start',
    forward: 0,
    up: -0.01,
    right: 0,
  };
  expect(problems(underMat)).toContain('attacker.leftHand is below the mat');

  const override = example();
  const pose = override.results[0].poses[1];
  const man = structuredClone(pose.attacker);
  man.leftFoot.target = { kind: 'space', from: 'start', forward: 0, up: -0.02, right: 0 };
  override.sizeOverrides.push({
    result: override.results[0].id,
    pose: pose.id,
    who: 'attacker',
    attackerSize: 'small',
    defenderSize: 'huge',
    man,
  });
  expect(problems(override)).toContain('leftFoot is below the mat');
});
