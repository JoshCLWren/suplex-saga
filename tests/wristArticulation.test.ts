import { expect, test } from 'vitest';
import fixture from './fixtures/body_slam.json';
import { readMove } from '../src/data/moveFile/check';
import { momentAt } from '../src/data/moveFile/sample';
import { dot, length, mix, sub, unit } from '../src/data/moveFile/vec';
import { filePlayback } from '../src/scenes/three/fromFile/matchPlayback';
import { articulateWrist, fingerCurl, wristPalm } from '../src/scenes/three/fromFile/wrist';
import { referenceSkeleton } from '../tools/moves/referenceRig';
import { rig } from './support/rig';

function example() {
  const checked = readMove(fixture);
  if (!checked.ok) throw Error(checked.problems.join('\n'));
  return structuredClone(checked.move);
}
test('wrist bounds include signed endpoints but reject overflow and unknown axes', () => {
  const move = example();
  const h = move.results[0].poses[0].attacker.rightHand;
  for (const [flexion, deviation, curl, valid] of [
    [-75, -30, 0, true],
    [75, 20, 1, true],
    [75.1, 0, 0, false],
    [-75.1, 0, 0, false],
    [0, -30.1, 0, false],
    [0, 20.1, 0, false],
    [0, 0, 1.1, false],
    [0, 0, -0.1, false],
  ] as const) {
    h.articulation = { flexion, deviation, curl };
    expect(readMove(move).ok).toBe(valid);
  }
  Object.assign(h.articulation!, { twist: 4 });
  expect(readMove(move).ok).toBe(false);
});
test('fractional curl interpolates continuously to the authored or named endpoint', () => {
  const h = example().results[0].poses[0].attacker.rightHand;
  const a = { ...h, articulation: { flexion: 0, deviation: 0, curl: 0.2 } };
  const b = { ...h, shape: 'grip' as const };
  expect(fingerCurl(a, b, 0.5)).toBeCloseTo((0.2 * 82 + 45) / 2);
  expect(fingerCurl(a, b, 0.501) - fingerCurl(a, b, 0.499)).toBeLessThan(0.1);
});
test('both hands remain on their feasible palm targets through a bent wrist, including backward seeks', () => {
  const move = example(),
    result = move.results[0],
    p = structuredClone(result.poses[0]);
  const d = p.defender;
  d.hips = { from: 'start', forward: 0.8, up: 0.94, right: 0 };
  d.facing = 180;
  d.pitch = 0;
  d.roll = 0;
  for (const [hand, sign] of [
    ['rightHand', -1],
    ['leftHand', 1],
  ] as const) {
    d[hand] = {
      shape: 'open',
      articulation: { flexion: -20, deviation: -12, curl: 0.1 },
      palm: null,
      elbow: { forward: -0.65, up: -0.71, right: -sign * 0.27 },
      target: { kind: 'space', from: 'start', forward: 0.86, up: 1.45, right: sign * 0.22 },
    };
  }
  const end = structuredClone(p);
  end.id = 'held';
  end.seconds = 1;
  end.ease = 'steady';
  for (const h of [end.defender.leftHand, end.defender.rightHand])
    h.articulation = { flexion: 42, deviation: 18, curl: 0.9 };
  result.poses = [p, end];
  move.sizeOverrides = [];
  const men = { attacker: referenceSkeleton(), defender: referenceSkeleton() };
  const player = filePlayback(men, move, result);
  const draw = (ms: number) => {
    player.draw(ms);
    for (const [s, sign] of [
      ['r', -1],
      ['l', 1],
    ] as const) {
      const palm = mix(men.defender.at('hand_' + s), men.defender.at('middle_01_' + s), 0.6);
      expect(length(sub(palm, [0.86, 1.45, sign * 0.22]))).toBeLessThan(0.002);
    }
    return men.defender.turned('hand_r');
  };
  const start = draw(0),
    late = draw(850);
  expect(start).not.toEqual(late);
  draw(340);
  expect(draw(850)).toEqual(late);
});

test('flexes palmward and deviates thumbward for mirrored hands on an arms-down bind rig', () => {
  for (const s of ['l', 'r']) {
    const h = example().results[0].poses[0].attacker.rightHand;
    for (const [flexion, deviation] of [
      [45, 0],
      [0, 20],
    ] as const) {
      const man = referenceSkeleton();
      const pose = { ...h, palm: null, articulation: { flexion, deviation } };
      const normal = wristPalm(man, s);
      const along = () => unit(sub(man.at('middle_01_' + s), man.at('hand_' + s)));
      const before = along();
      articulateWrist(man, s, pose, pose, 0, (v) => v);
      const after = along();
      expect(dot(before, after)).toBeCloseTo(Math.cos(((flexion + deviation) * Math.PI) / 180), 6);
      if (flexion) expect(dot(after, normal)).toBeCloseTo(Math.sin(Math.PI / 4), 6);
      else expect(after[0]).toBeCloseTo(Math.sin(Math.PI / 9), 6);
    }
  }
});

test('a single articulated key blends in and out without changing either neighbouring unarticulated key', () => {
  const move = example(),
    r = move.results[0],
    original = r.poses[0];
  const h = original.attacker.rightHand;
  h.target = { kind: 'space', from: 'start', forward: 0.1, up: 1.3, right: 0.23 };
  h.palm = { forward: 1, up: 0, right: 0 };
  h.shape = 'grip';
  r.poses = [0, 1, 2, 3, 4].map((i) => ({ ...structuredClone(original), id: 'pose_' + i, seconds: i, ease: 'steady' }));
  move.sizeOverrides = [];
  const base = { attacker: rig(), defender: rig() },
    basePlayback = filePlayback(base, move, r);
  basePlayback.draw(1000);
  const before = base.attacker.turned('hand_r');
  r.poses[2].attacker.rightHand.articulation = { flexion: 35, deviation: -12, curl: 0.1 };
  const men = { attacker: rig(), defender: rig() },
    play = filePlayback(men, move, r);
  for (const ms of [999.999, 1000, 1000.001, 2999.999, 3000, 3000.001]) {
    play.draw(ms);
    const current = men.attacker.turned('hand_r');
    const similarity = Math.abs(current.reduce((n, v, i) => n + v * before[i], 0));
    expect(similarity, 'time ' + ms).toBeGreaterThan(1 - 1e-6);
  }
});

test('palm roll crosses the signed-angle seam by two degrees, not a full turn', () => {
  const h = example().results[0].poses[0].attacker.rightHand;
  const pose = (degrees: number) => {
    const radians = (degrees * Math.PI) / 180;
    return {
      ...h,
      articulation: { flexion: 0, deviation: 0 },
      palm: { forward: Math.sin(radians), up: -Math.cos(radians), right: 0 },
    };
  };
  const man = rig();
  articulateWrist(man, 'r', pose(179), pose(-179), 0.5, (v) => v);
  expect(dot(wristPalm(man, 'r'), [0, 1, 0])).toBeCloseTo(1, 8);
});

test('a wrist value in a size override affects exactly that role, pose and pairing before sampling', () => {
  const move = example(),
    o = move.sizeOverrides[0];
  o.man.rightHand.articulation = { flexion: 15, deviation: -10 };
  const result = move.results.find((r) => r.id === o.result)!,
    time = result.poses.find((p) => p.id === o.pose)!.seconds;
  const correct = momentAt(move, result, time, o.attackerSize, o.defenderSize);
  expect(correct.from[o.who].rightHand.articulation).toEqual(o.man.rightHand.articulation);
  expect(correct.from.attacker.rightHand.articulation).toBeUndefined();
  expect(correct.to[o.who].rightHand.articulation).toBeUndefined();
  expect(momentAt(move, result, time, 'medium', 'medium').from[o.who].rightHand.articulation).toBeUndefined();
  o.man.rightHand.articulation.deviation = 99;
  expect(readMove(move).ok).toBe(false);
});
