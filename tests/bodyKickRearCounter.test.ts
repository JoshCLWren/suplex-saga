import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { matchSpec, matchStance, resultOf } from '../src/data/moveFile/catalogue';
import { readMove } from '../src/data/moveFile/check';
import { whyNot } from '../src/systems/moveRules';

function shipped(id: string) {
  const read = readMove(JSON.parse(readFileSync('moves/' + id + '.json', 'utf8')));
  if (!read.ok) throw Error(read.problems.join('; '));
  return read.move;
}

test('a dodged Body Kick keeps turning over a planted support foot and exposes the kicker, not the dodger', () => {
  const move = shipped('body_kick');
  const miss = resultOf(move, 'dodge');
  if (!miss) throw Error('missing dodge');
  const sweep = miss.poses.slice(miss.poses.findIndex((p) => p.id === 'impact'));
  expect(sweep.length).toBeGreaterThan(4);
  const start = sweep[0].attacker;
  for (const [i, pose] of sweep.entries()) {
    expect(pose.attacker.leftFoot.target).toEqual(start.leftFoot.target);
    const delta = (sweep[i - 1]?.attacker.facing ?? start.facing) - pose.attacker.facing;
    expect(delta).toBeGreaterThanOrEqual(0);
    expect(delta).toBeLessThan(45);
  }
  const end = sweep.at(-1);
  if (!end) throw Error('missing finish');
  expect(end.attacker.facing).toBe(-180);
  expect(end.attacker.rightFoot.target).toMatchObject({ kind: 'space', up: 0 });
  expect(miss.defenderEnds).toBe('standing');
  expect(miss.attackerEnds).toBe('turned_away');
  for (const outcome of ['land', 'block'] as const) expect(resultOf(move, outcome)?.attackerEnds).toBe('standing');
  const german = matchSpec(shipped('german_suplex'));
  const dodger = { sta: 75, maxSta: 100, momentum: 20, onTop: false, injury: null };
  const kicker = { stance: matchStance(miss.attackerEnds), hpRatio: 0.8, staRatio: 0.8 };
  expect(whyNot(german, dodger, { ...kicker, stance: 'up' })).toBe('Get behind him first');
  expect(whyNot(german, dodger, kicker)).toBeNull();
});
