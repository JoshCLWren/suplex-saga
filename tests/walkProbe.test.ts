import { correct, plan } from '../tools/experiments/walk-probe/plant';
import { rig } from './support/rig';
import { about } from '../src/data/moveFile/vec';
import { expect, test } from 'vitest';
import { walkFrames } from '../tools/experiments/walk-probe/walk';
import { metrics, nativeFrames } from '../tools/experiments/walk-probe/measure';
import { poseFor } from '../src/scenes/three/poses';
import { walkFrame } from '../src/systems/paperDoll';

// Minimal original skeleton, no upstream animation data required for tests.
function sample() {
  const joint = (name: string, offset: string, children = '') => `JOINT ${name}
{
OFFSET ${offset}
CHANNELS 3 Zrotation Xrotation Yrotation
${children}}
`;
  const limbs = ['left', 'right']
    .map((side) =>
      ['Arm', 'Leg']
        .map((part) => {
          const offset = side === 'left' ? '-1 -1 0' : '1 -1 0';
          return joint(
            side + 'Upper' + part,
            offset,
            joint(side + 'Lower' + part, offset, joint(side + (part === 'Arm' ? 'Hand' : 'Foot'), '0 -1 0'))
          );
        })
        .join('')
    )
    .join('');
  const channels = Array(42).fill(0).join(' ');
  return `HIERARCHY
ROOT hips
{
OFFSET 0 0 0
CHANNELS 6 Xposition Yposition Zposition Zrotation Xrotation Yrotation
${joint('neck', '0 1 0')}${limbs}}
MOTION
Frames: 2
Frame Time: 0.25
0 0 0 ${channels}
10 0 100 ${channels}`;
}
test('BVH world directions use side-relative out and preserve centimetre root travel at the last sample', () => {
  const frames = walkFrames(sample());
  expect(frames).toEqual(walkFrames(sample()));
  expect(frames[1]).toMatchObject({ seconds: 0.25, forward: 1, right: 0.1 });
  expect(frames[0].pose.armL[0][2]).toBeCloseTo(Math.SQRT1_2);
  expect(frames[0].pose.armR).toEqual(frames[0].pose.armL.map(([x, y, z]) => [x, y, Math.abs(z)]));
  expect(nativeFrames(frames)[1]).toEqual({ seconds: 0.25, forward: 1, right: 0, pose: poseFor(walkFrame(2)) });
});
test('missing joints, corrupt rows and absent contact evidence cannot pass silently', () => {
  expect(() => walkFrames(sample().replace('leftFoot', 'missing'))).toThrow(/leftFoot/);
  expect(() => walkFrames(sample().replace('10 0 100', '10 NaN 100'))).toThrow(/channels/);
  expect(() => walkFrames('')).toThrow(/table/);
  expect(() => metrics([], 0)).toThrow();
});
test('ankle travel is measured only between successive near-mat samples', () => {
  const rows: Parameters<typeof metrics>[0] = [0, 1, 2, 3].map((seconds) => {
    const foot = {
      ball: [seconds, 0, 0] as [number, number, number],
      low: seconds === 2 ? 1 : 0,
      x: seconds,
      z: 0,
      flexion: 0,
      arm: [1, 0, 0] as [number, number, number],
    };
    return { seconds, root: [seconds, 0, 0], left: foot, right: foot };
  });
  expect(metrics(rows, 0)).toMatchObject({
    travel: 3,
    noContact: 1,
    left: { windows: 2, contactFrames: 3, maxDrift: 1, meanNearStep: 1 },
  });
});

test('slow support has a single anchor with eased edges, distinct from swing and release', () => {
  const rows = [1, 0, 0, 0, 0, 0, 1].map((low, seconds) => {
    const foot = { low, x: seconds / 10, z: 0, ball: [seconds / 10 + 0.1, 0, 0] };
    return { seconds, left: foot, right: { ...foot, x: seconds * 2 } };
  });
  const keys = plan(rows, 'left', 1, 0.03, 2);
  expect(keys.map((k) => k?.weight ?? 0)).toEqual([0, 0, 0.5, 1, 0.5, 0, 0]);
  expect(keys[2]!.x).toBeCloseTo(keys[4]!.x);
  rows[2].left.ball[0] += 0.04;
  expect(plan(rows, 'left', 1, 0.03, 2)[2]!.x).toBeCloseTo(keys[2]!.x - 0.04);
  rows[2].left.ball = [];
  expect(() => plan(rows, 'left', 1, 0.03, 2)).toThrow(/track/);
  expect(plan(rows, 'right', 1, 0.03, 2)).toEqual(rows.map(() => null));
  expect(() => plan([rows[0], rows[0]], 'left', 1, 0.03, 2)).toThrow();
});

test('release preserves swing and unreachable targets leave the rig unchanged', () => {
  const man = rig();
  man.turnBone('calf_l', about([0, 0, 1], -30));
  const start = man.at('foot_l');
  const sole = { low: () => 0.05 };
  expect(correct(man, sole, 'l', null)).toBeUndefined();
  expect(correct(man, sole, 'l', { x: 3, z: 0, weight: 1 })).toMatchObject({
    status: 'fail',
    reach: { clamp: 'outer' },
  });
  expect(man.at('foot_l')).toEqual(start);
  expect(() => correct(man, { low: () => undefined }, 'l', null)).toThrow(/Missing sole/);
  expect(() => correct(man, sole, 'l', { x: NaN, z: 0, weight: 1 })).toThrow();
});

test('penetration lift changes only the affected leg, preserving pelvis and opposite foot', () => {
  const man = rig();
  man.turnBone('calf_l', about([0, 0, 1], -30));
  const start = man.at('foot_l'),
    other = man.at('foot_r'),
    pelvis = man.at('pelvis');
  const sole = { low: () => man.at('foot_l')[1] - start[1] - 0.02 };
  expect(correct(man, sole, 'l', null)?.status).toBe('pass');
  expect(sole.low()).toBeCloseTo(0);
  expect(man.at('foot_r')).toEqual(other);
  expect(man.at('pelvis')).toEqual(pelvis);
});

test('toe roll closes a small gap without lengthening the leg and reports a failed bracket', () => {
  function attempt(movable: boolean) {
    const man = rig();
    man.turnBone('calf_l', about([0, 0, 1], -30));
    // Orient the boot like the neutral bind foot after posing the leg.
    man.setTurned('foot_l', [0, 0, 0, 1]);
    const [x, y, z] = man.at('foot_l');
    const start = man.at('ball_l')[1];
    const sole = { low: () => 0.01 + (movable ? man.at('ball_l')[1] - start : 0) };
    const result = correct(man, sole, 'l', { x, z, weight: 1 });
    expect(man.at('foot_l')[1]).toBeCloseTo(y);
    return result;
  }
  expect(attempt(true)?.status).toBe('pass');
  expect(attempt(false)).toMatchObject({ status: 'fail', reason: 'Residual sole gap after toe roll' });
});
