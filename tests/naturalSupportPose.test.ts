import { describe, expect, it } from 'vitest';
import { POSE, DOLL_FRAME_COUNT, WALK_STEPS } from '../src/systems/paperDoll';
import { poseFor } from '../src/scenes/three/poses';
import { neutralPoseData } from '../src/data/neutralPoseData';
import { settleFrame } from '../src/scenes/stage/settle';
import { INHALE_TIRED, EXHALE_TIRED } from '../src/scenes/three/matchIdlePose';
import { GYM_SHEET_FRAMES } from '../src/scenes/three/gymSheetFrames';

describe('natural model-space support poses', () => {
  it('breathes with a natural staggered low ready stance and stable limb directions', () => {
    const idle = poseFor(POSE.IDLE);
    expect(idle.seen).not.toBe(true);
    expect(idle.planted).toBe(true);
    expect(idle.relaxedHands).toBe(true);
    for (const arm of [idle.armL, idle.armR]) {
      expect(Math.abs(arm[0][2]) / Math.hypot(...arm[0])).toBeLessThan(0.32);
      expect(arm[0][1]).toBeLessThan(-0.9);
      expect(arm[1][1]).toBeLessThan(-0.25);
      expect(arm[1][0]).toBeGreaterThan(0.75);
    }
    expect(idle.armL).not.toEqual(idle.armR);
    expect(idle.legL[0][0]).toBeGreaterThan(0);
    expect(idle.legR[0][0]).toBeLessThan(0);
    for (let step = 0; step < WALK_STEPS; step++) {
      const breath = poseFor(POSE.BREATH + step);
      expect(breath).toEqual({ ...idle, lean: idle.lean + neutralPoseData.breathLeanOffsets[step] });
    }
  });

  it('stands upright even when spent, without sweeping elbows outwards or kneeling', () => {
    for (const frame of [POSE.STAND, POSE.EXHAUSTED]) {
      const pose = poseFor(frame);
      expect(pose.seen).not.toBe(true);
      expect(pose.roll ?? 0).toBe(0);
      expect(pose.planted).toBe(true);
      expect(pose.relaxedHands).toBe(true);
      for (const limb of [pose.armL, pose.armR, pose.legL, pose.legR]) {
        expect(limb[0][1]).toBeLessThan(-0.9);
        expect(limb[1][1]).toBeLessThan(-0.85);
        expect(Math.abs(limb[0][2])).toBeLessThan(0.3);
      }
    }
    expect(poseFor(POSE.EXHAUSTED).lean).toBeGreaterThan(poseFor(POSE.STAND).lean);
  });

  it('alternates opposite arms and legs in both walking and running', () => {
    for (const cycle of [POSE.CYCLE, POSE.RUN]) {
      for (const step of [0, 2]) {
        const p = poseFor(cycle + step);
        expect(p.seen).not.toBe(true);
        expect(Math.sign(p.armL[0][0])).toBe(-Math.sign(p.legL[0][0]));
        expect(Math.sign(p.armR[0][0])).toBe(-Math.sign(p.legR[0][0]));
        expect(Math.sign(p.armL[0][0])).toBe(-Math.sign(p.armR[0][0]));
      }
      expect(poseFor(cycle).armL[0][0]).toBe(-poseFor(cycle + 2).armL[0][0]);
    }
    expect(poseFor(POSE.WALK_1)).toEqual(poseFor(POSE.CYCLE));
    expect(poseFor(POSE.WALK_2)).toEqual(poseFor(POSE.CYCLE + 2));
  });

  it('selects separate face-down and active cover frames without changing existing ids', () => {
    expect(POSE.COVER).toBe(15);
    expect(POSE.FACE_DOWN).toBe(85);
    expect(DOLL_FRAME_COUNT).toBe(96);
    expect(settleFrame('fall', 1, true)).toBe(POSE.FACE_DOWN);
    expect(settleFrame('fall', 1, false)).toBe(POSE.FLAT);
    const faceDown = poseFor(POSE.FACE_DOWN);
    const cover = poseFor(POSE.COVER);
    expect(faceDown.roll).toBeLessThan(-80);
    for (const leg of [faceDown.legL, faceDown.legR]) {
      expect(Math.abs(leg[1][1])).toBeLessThan(0.05);
    }
    expect(cover.legR[1][1]).toBeGreaterThan(0.5);
    const legacyFrames = GYM_SHEET_FRAMES.filter((frame) => frame !== INHALE_TIRED && frame !== EXHALE_TIRED);
    expect(new Set(GYM_SHEET_FRAMES).size).toBe(41);
    expect(GYM_SHEET_FRAMES).toHaveLength(41);
    expect(legacyFrames).toHaveLength(39);
    expect(GYM_SHEET_FRAMES).toContain(POSE.COVER);
    expect(GYM_SHEET_FRAMES).toContain(POSE.FACE_DOWN);
    expect(GYM_SHEET_FRAMES).toContain(POSE.SIT);
    expect(Math.max(...legacyFrames)).toBeLessThan(DOLL_FRAME_COUNT);
  });
});
