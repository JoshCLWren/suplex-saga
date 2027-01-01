import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { physicalModel } from '../tools/moves/physicalModel';
import { physicalTimes, defaults } from '../tools/moves/physicalCheck';
import { groundSample } from '../tools/moves/groundSample';
import { checkGround, type GroundSample, type Support } from '../tools/moves/groundSupport';

// Match plants.ts SETTLE. For this hold allow one settle distance per default sampler tick,
// scaled by elapsed seconds. This is a fixture budget, not a human speed limit.
const drift = 0.05;
const limits = {
  gap: defaults.contactTolerance,
  penetration: defaults.floorTolerance,
  drift,
  rootSpeed: drift * defaults.hz,
  jointSpeed: drift * defaults.hz,
};
const kneel: Support = { phase: 'kneeling', plants: ['left_knee'] };
const flight: Support = { phase: 'airborne', reason: 'jump' };
const release: Support = { phase: 'release', reason: 'replant hand' };

test('source rigs: sampled hold, hovering knee and displaced pelvis', async () => {
  const read = readMove(JSON.parse(readFileSync('moves/iron_forearm.json', 'utf8')));
  if (!read.ok) throw Error(read.problems.join());
  const move = read.move;
  const result = move.results.find((r) => r.id === 'hit')!;
  const [actor, partner] = await Promise.all([physicalModel('kojiro-sakamoto'), physicalModel('tane-whakatau')]);
  const men = { attacker: actor.skeleton, defender: partner.skeleton };
  const first = result.poses[0].attacker;
  for (const pose of result.poses) pose.attacker = first;
  const times = [...physicalTimes(result, defaults.hz)].slice(0, 3);
  function sample(support: Support) {
    const player = filePlayback(men, move, result);
    return times.map(({ seconds }) => {
      player.draw(seconds * 1000);
      return groundSample(actor, 'attacker', seconds, support);
    });
  }
  const feet = sample({ phase: 'grounded', plants: ['left_foot'] });

  const failures = (samples: GroundSample[]) => checkGround(samples, limits).flatMap((r) => r.failures);
  expect(failures(feet)).toEqual([]);
  expect(failures(feet.map((f) => ({ ...f, support: kneel })))).toContainEqual(
    expect.objectContaining({ rule: 'gap', site: 'left_knee' })
  );
  // In-memory contact fixture. Bend a leg down with the ankle behind the hip.
  first.hips.up = 0.55;
  Object.assign(first.leftFoot.target, { forward: first.hips.forward - 0.45 });
  first.leftFoot.knee = { forward: 0, up: -1, right: 0 };
  const low = sample(kneel);

  expect(failures(low)).toEqual([]);
  expect(failures([feet[0], low[1]])).toContainEqual(expect.objectContaining({ rule: 'step', site: 'root' }));
  // Raise the entire hold clear of the mat, including both ankle targets.
  first.hips.up += 1;
  for (const foot of [first.leftFoot, first.rightFoot]) Object.assign(foot.target, { up: 1 });
  const airborne = sample(flight);
  expect(airborne.every((f) => Object.values(f.gaps).every((g) => g > limits.gap))).toBe(true);
  expect(failures(airborne)).toEqual([]);
}, 60000);

function frame(seconds: number, x: number, support: Support): GroundSample {
  const origin = [0, 0, 0] as const;
  return {
    seconds,
    support,
    root: origin,
    joints: {
      left_hand: [x, 0, 0],
      right_hand: origin,
      left_knee: origin,
      right_knee: origin,
      left_foot: origin,
      right_foot: origin,
      left_elbow: origin,
      right_elbow: origin,
    },
    gaps: { left_hand: 0, right_hand: 0, left_knee: 0, right_knee: 0, left_foot: 0, right_foot: 0 },
  };
}
test('continuous hand drift accumulates until release and flight retains joint bounds', () => {
  const hand: Support = { phase: 'grounded', plants: ['left_hand'] };
  const samples = [frame(0, 0, hand), frame(1, 0.03, hand), frame(2, 0.06, hand)];
  const rows = checkGround(samples, limits);
  expect(rows).toEqual(checkGround(samples, limits));
  expect(rows.flatMap((r) => r.failures)).toEqual([{ rule: 'drift', site: 'left_hand', metres: 0.06, limit: drift }]);
  samples[1].support = release;
  samples.push(frame(3, 0.1, flight));
  expect(checkGround(samples, limits).flatMap((r) => r.failures)).toEqual([]);
  samples.push(frame(3.01, 0.2, flight));
  expect(checkGround(samples, limits).at(-1)?.failures).toMatchObject([{ site: 'left_hand', rule: 'step' }]);
  expect(() => checkGround([samples[0], samples[0]], limits)).toThrow(/increasing/);
  expect(() => checkGround([samples[0], frame(1, 0, { phase: 'kneeling', plants: ['left_hand'] })], limits)).toThrow(
    /knee/
  );
});
