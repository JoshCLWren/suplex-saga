import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readMove } from '../src/data/moveFile/check';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { physicalModel } from '../tools/moves/physicalModel';
import { physicalTimes, defaults } from '../tools/moves/physicalCheck';
import { groundSample } from '../tools/moves/groundSample';
import {
  checkGround,
  checkResting,
  type GroundSample,
  type RestSite,
  type Support,
} from '../tools/moves/groundSupport';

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

// A downed body, synthetic: gaps in metres of each rest site above the mat.
function lying(gaps: Partial<Record<RestSite, number>>, support: Support): GroundSample {
  const at = [0, 0, 0] as const;
  const base = frame(0, 0, support);
  const sites = Object.keys(gaps) as RestSite[];
  return { ...base, gaps: { ...base.gaps, ...gaps }, rest: Object.fromEntries(sites.map((s) => [s, at])) };
}
const body: RestSite[] = ['back', 'head', 'hip', 'left_heel', 'right_heel'];
const resting = (touch?: 'all' | 'any'): Support => ({ phase: 'resting', plants: [...body, 'left_knee'], touch });
const down = { back: 0.01, head: 0.04, hip: 0.02, left_heel: 0.3, right_heel: 0.3, left_knee: 0.25 };

test('resting support: declared sites are measured, floating and sinking bodies fail, heels alone do not carry a body', () => {
  // All declared sites must be down, so the lifted heel and knee fail their gap rule.
  const all = checkResting(lying(down, resting('all')), limits);
  expect(all.failures.map((f) => `${f.rule}:${f.site}`).sort()).toEqual([
    'gap:left_heel',
    'gap:left_knee',
    'gap:right_heel',
  ]);
  // Any: the lowest torso site (back, head, hip) carries it; lifted heels and knees are not required to touch.
  expect(checkResting(lying(down, resting('any')), limits).failures).toEqual([]);
  const floating = { ...down, back: 0.3, head: 0.35, hip: 0.32, left_heel: 0.005, right_heel: 0.0 };
  expect(checkResting(lying(floating, resting('any')), limits).failures).toEqual([
    { rule: 'gap', site: 'back', metres: 0.3, limit: limits.gap },
  ]);
  const sunk = { ...down, hip: -0.1, left_heel: -0.05 };
  const sinking = checkResting(lying(sunk, resting('any')), limits).failures;
  expect(sinking.map((f) => f.site).sort()).toEqual(['hip', 'left_heel']);
  expect(sinking.every((f) => f.rule === 'penetration')).toBe(true);
});

test('resting support: undeclared, unmeasured and unexplained support throws instead of passing', () => {
  const ok = lying(down, resting('any'));
  expect(() => checkResting({ ...ok, support: { phase: 'grounded', plants: ['left_foot'] } }, limits)).toThrow(
    /declared/
  );
  expect(() => checkResting({ ...ok, support: { phase: 'airborne', reason: 'jump' } }, limits)).toThrow(/declared/);
  expect(() => checkResting({ ...ok, support: { phase: 'resting', plants: ['left_foot'] } }, limits)).toThrow(
    /body site/
  );
  expect(() =>
    checkResting({ ...ok, support: { phase: 'resting', plants: ['left_heel'], touch: 'any' } }, limits)
  ).toThrow(/torso/);
  expect(() => checkResting({ ...ok, gaps: { ...ok.gaps, back: NaN } }, limits)).toThrow(/Missing gap for back/);
  expect(() => checkResting({ ...ok, rest: {} }, limits)).toThrow(/Missing point for back/);
  expect(() => checkResting(lying(down, { phase: 'release', reason: '  ' }), limits)).toThrow();
});

test('resting support: a body on hands and knees is carried by them; one hand or one knee alone floats', () => {
  const plants: RestSite[] = ['back', 'head', 'hip'];
  const support: Support = {
    phase: 'resting',
    touch: 'any',
    plants: [...plants, 'left_hand', 'right_hand', 'left_knee', 'right_knee'],
  };
  const allFours = {
    back: 0.4,
    head: 0.45,
    hip: 0.35,
    left_hand: 0.01,
    right_hand: 0.02,
    left_knee: 0.0,
    right_knee: 0.03,
  };
  const with4 = (gaps: Record<string, number>): GroundSample => {
    const base = lying({}, support);
    const sites = Object.keys(gaps);
    const joints = Object.fromEntries(sites.map((k) => [k, [0, 0, 0]]));
    return {
      ...base,
      gaps: { ...base.gaps, ...gaps },
      joints: { ...base.joints, ...joints },
      rest: { back: [0, 0, 0], head: [0, 0, 0], hip: [0, 0, 0] },
    };
  };
  expect(checkResting(with4(allFours), limits).failures).toEqual([]);
  // Hands down but both knees up: nothing carries the body.
  const noKnees = checkResting(with4({ ...allFours, left_knee: 0.3, right_knee: 0.3 }), limits).failures;
  expect(noKnees).toEqual([{ rule: 'gap', site: 'hip', metres: 0.35, limit: limits.gap }]);
  // Hands and knees up too: floating.
  expect(checkResting(with4({ ...allFours, left_hand: 0.3, right_hand: 0.3 }), limits).failures).toHaveLength(1);
  // A body lying on its torso is unchanged by the hands and knees rule.
  expect(checkResting(with4({ ...allFours, hip: 0.01 }), limits).failures).toEqual([]);
});
