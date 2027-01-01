import { describe, expect, it } from 'vitest';
import { matchIdleFrame } from '../src/scenes/battle/matchIdle';
import { GYM_SHEET_FRAMES } from '../src/scenes/three/gymSheetFrames';
import { MATCH_IDLE_FRAMES, matchIdlePose, INHALE_TIRED, EXHALE_TIRED } from '../src/scenes/three/matchIdlePose';
import { neutralSupport } from '../src/data/neutralPoseData';
import { DOLL_SHEET_H, DOLL_FRAME_H, dollFrameOrigin, POSE } from '../src/systems/paperDoll';

describe('ordinary singles planted match idle', () => {
  it('cycles guard and tired breathing separately and desynchronizes opponents', () => {
    const cycle = (fresh: number, index = 0) =>
      Array.from({ length: 250 }, (_, i) => matchIdleFrame(i * 10, index, fresh, false));
    expect(new Set(cycle(1))).toEqual(new Set([POSE.IDLE, ...MATCH_IDLE_FRAMES.slice(0, 4)]));
    expect(new Set(cycle(0.2))).toEqual(new Set([POSE.EXHAUSTED, INHALE_TIRED, EXHALE_TIRED]));
    expect(cycle(1, 0)).not.toEqual(cycle(1, 1));
  });

  it('shows only steady state when reduced motion is set', () => {
    for (const now of [0, 240, 3401]) {
      expect(matchIdleFrame(now, 1, 1, true)).toBe(POSE.IDLE);
      expect(matchIdleFrame(now, 1, 0.2, true)).toBe(POSE.EXHAUSTED);
    }
  });

  it('uses actual stance cells in the existing-size atlas without changing boot targets or model scale', () => {
    for (const frame of MATCH_IDLE_FRAMES) {
      expect(GYM_SHEET_FRAMES).toContain(frame);
      expect(dollFrameOrigin(frame)[1] + DOLL_FRAME_H).toBeLessThanOrEqual(DOLL_SHEET_H);
      expect(matchIdlePose(frame)).toMatchObject({
        planted: true,
        legL: neutralSupport.idle.legL,
        legR: neutralSupport.idle.legR,
        relaxedHands: true,
      });
      expect(matchIdlePose(frame)?.yaw).toBe(neutralSupport.idle.yaw);
      expect(matchIdlePose(frame)?.lift).toBeUndefined();
    }
    expect(matchIdlePose(POSE.IDLE)).toBeUndefined();
    expect(matchIdlePose(POSE.FLAT)).toBeUndefined();
    expect(matchIdlePose(POSE.FACE_DOWN)).toBeUndefined();
    expect(matchIdlePose(POSE.SIT)).toBeUndefined();
  });
});
