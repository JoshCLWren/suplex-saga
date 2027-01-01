import { describe, expect, it } from 'vitest';
import { neutralSupport } from '../src/data/neutralPoseData';
import { PREVIEW_IDLE_FRAMES, previewIdlePose } from '../src/scenes/three/previewIdle';

describe('selected model idle pose', () => {
  it('starts at the actual standing portrait pose', () => {
    expect(previewIdlePose(0)).toEqual({ ...neutralSupport.stand, yaw: 76, nod: 0 });
  });

  it('preserves planted legs, arms, relaxed hands, model angle and scale while breathing', () => {
    for (let i = 0; i < PREVIEW_IDLE_FRAMES; i++) {
      const pose = previewIdlePose(i);
      expect(pose.planted).toBe(true);
      expect(pose.relaxedHands).toBe(true);
      expect(pose.legL).toEqual(neutralSupport.stand.legL);
      expect(pose.legR).toEqual(neutralSupport.stand.legR);
      expect(pose.armL).toEqual(neutralSupport.stand.armL);
      expect(pose.armR).toEqual(neutralSupport.stand.armR);
      expect(pose.yaw).toBe(76);
      expect(pose.lift).toBeUndefined();
      expect(Math.abs(pose.lean - neutralSupport.stand.lean)).toBeLessThanOrEqual(1.6);
    }
    expect(previewIdlePose(4).lean).not.toBe(previewIdlePose(12).lean);
    expect(previewIdlePose(PREVIEW_IDLE_FRAMES).lean).toBeCloseTo(previewIdlePose(0).lean);
  });
});
