import { expect, test } from 'vitest';
import { REF, REF_COUNT_ARC, REF_GAIT, REF_ATLAS_FRAMES } from '../src/data/refereeAsset';
import { REF_WALK_METRES_PER_SECOND, refereeCountKeys, refereeGaitFrame } from '../src/scenes/stage/refereeMotion';
import { refereeAtlasPoses } from '../tools/roster/refereeMotionPoses';
test('distance-calibrated gait samples all eight contacts and repeats without a scale factor', () => {
  let travelled = 0;
  for (const [i, distance] of REF_GAIT.advanceMetres.entries()) {
    expect(refereeGaitFrame(travelled + distance / 2)).toBe(REF_GAIT.frames[i]);
    travelled += distance;
  }
  expect(refereeGaitFrame(travelled + 0.001)).toBe(REF_GAIT.frames[0]);
  expect(REF_WALK_METRES_PER_SECOND).toBeCloseTo(travelled / 0.52, 10);
});
test('all counts lift then descend, all visual keys precede the original slap cue', () => {
  for (const [ms, first] of [
    [520, true],
    [520, false],
    [650, false],
  ] as const) {
    const keys = refereeCountKeys(ms, first);
    expect(keys.map((k) => k.at)).toEqual(keys.map((k) => k.at).sort((a, b) => a - b));
    expect(keys.at(-1)?.at).toBeLessThan(ms);
    expect(keys.slice(-6).map((k) => k.frame)).toEqual(REF_COUNT_ARC);
    expect(keys[0].frame).toBe(first ? REF.CROUCH : REF.SLAP);
    expect(keys.slice(1).some((k) => k.frame === REF.SLAP)).toBe(false);
    expect(keys.slice(1, 7).map((k) => k.frame)).toEqual([...REF_COUNT_ARC].reverse());
  }
});
test('all atlas frames have real poses and count articulation preserves grounded support and trunk exactly', () => {
  const poses = refereeAtlasPoses();
  expect([...poses.keys()]).toEqual(REF_ATLAS_FRAMES);
  const raised = poses.get(REF.HAND_UP)!;
  for (const frame of [...REF_COUNT_ARC, REF.SLAP]) {
    const sample = poses.get(frame)!;
    expect({ ...sample, armR: raised.armR }).toEqual(raised);
    expect(sample.armR).not.toEqual(raised.armR);
  }
});
