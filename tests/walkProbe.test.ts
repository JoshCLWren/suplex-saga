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
