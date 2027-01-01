import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { bend, REACH_EPSILON, type Vec } from '../src/data/moveFile/vec';
import { defaults, physicalScan } from '../tools/moves/physicalCheck';
import { physicalModel } from '../tools/moves/physicalModel';
import { plantReach } from '../tools/moves/plantReach';

const tolerance = defaults.contactTolerance;
test('synthetic two-link plants preserve inner and outer clamp witnesses under translation and reflection', () => {
  function measure(distance: number, sign: number) {
    const root: Vec = [sign, 1, 0],
      requested: Vec = [sign * (1 + distance), 1, 0];
    const upper = 1,
      lower = 0.5;
    const solved = bend(root, requested, upper, lower, [0, 1, 0]).end;
    return plantReach(
      { role: 'attacker', limb: sign === 1 ? 'leftFoot' : 'rightFoot', root, upper, lower, requested, solved },
      tolerance
    );
  }
  for (const sign of [-1, 1]) {
    expect(measure(1, sign).status).toBe('pass');
    expect(measure(0.25, sign)).toMatchObject({ status: 'fail', reach: { clamp: 'inner' } });
    expect(measure(2, sign)).toMatchObject({ status: 'fail', reach: { clamp: 'outer' } });
    expect(measure(2, sign).metres).toBeCloseTo(0.5 + REACH_EPSILON);
    expect(measure(1.5, sign)).toMatchObject({ status: 'unknown', reach: { clamp: 'outer' } });
  }
  expect(plantReach(undefined, tolerance).status).toBe('unknown');
});

test('actual Kojiro and Tane palm and sole goals pass nearby and expose distant clamps', async () => {
  const read = readMove(JSON.parse(readFileSync('moves/iron_forearm.json', 'utf8')));
  if (!read.ok) throw Error(read.problems.join());
  const move = read.move;
  const pose = move.results.find((r) => r.id === 'hit')!.poses[0];
  const actor = pose.attacker;
  actor.hips.up = 0.35;
  actor.pitch = 90;
  const [a, b] = await Promise.all([physicalModel('kojiro-sakamoto'), physicalModel('tane-whakatau')]);
  for (const [attacker, defender] of [
    [a, b],
    [b, a],
  ]) {
    for (const far of [false, true]) {
      for (const limb of ['leftHand', 'rightFoot'] as const) {
        actor[limb].target = {
          kind: 'space',
          from: 'start',
          forward: actor.hips.forward + (far ? 3 : limb === 'leftHand' ? 0.5 : 0.25),
          right: limb === 'leftHand' ? -0.2 : 0.15,
          up: 0,
        };
      }
      const scan = physicalScan(
        move,
        { attacker, defender },
        { ...defaults, key: pose.id, outcome: 'hit', reach: true }
      );
      const readings = [];
      for (const row of scan) {
        if (row.category !== 'reach') break;
        if (row.role === 'attacker' && ['leftHand', 'rightFoot'].includes(row.part)) readings.push(row);
        if (readings.length === 2) break;
      }
      expect(readings.map((r) => r.part)).toEqual(['leftHand', 'rightFoot']);
      for (const row of readings) {
        expect(row.status, JSON.stringify(row)).toBe(far ? 'fail' : 'pass');
        expect(row.reach?.clamp).toBe(far ? 'outer' : 'none');
        expect(row.metres).toBeCloseTo(row.reach!.residual);
      }
    }
  }
}, 30000);
