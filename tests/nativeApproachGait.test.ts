import { describe, expect, test, vi } from 'vitest';
import { advanceNativeApproach, gaitDistance, gaitDuration, gaitFrame } from '../src/scenes/stage/nativeApproach';
import { POSE, walkFrame } from '../src/systems/paperDoll';
import { poseFor } from '../src/scenes/three/poses';
import { GAIT_GYM_FRAMES } from '../src/scenes/three/gymSheetFrames';

const metre = 100;
const picture = (x: number, flipX: boolean) => ({
  x,
  y: 400,
  flipX,
  setPosition(nx: number, ny: number) {
    this.x = nx;
    this.y = ny;
    return this;
  },
  setFrame: vi.fn(),
});

describe('ordinary fitted native approach gait', () => {
  test('measured stride and pace use actual travelled distance, not the other actor clock', () => {
    expect(gaitDistance({ from: 0, to: 23, ms: 1 }, 400, 400, metre)).toBeCloseTo(0.23);
    expect(gaitDuration(0.23)).toBeCloseTo(150);
    expect(gaitDuration(0.92)).toBeCloseTo(600);
    expect(gaitDistance({ from: 10, to: 10, ms: 1 }, 400, 423, metre)).toBeCloseTo(0.23);
    expect(gaitDuration(0.043)).toBe(1);
    expect(gaitFrame(0.043, 1, false)).toBeUndefined();
    expect(gaitFrame(0.92, 0.25, false)).toBe(walkFrame(1));
    expect(gaitFrame(0.92, 0.25, true)).toBe(walkFrame(3));
  });

  test.each([false, true])(
    'a stationary/short-step defender stays in pose while the attacker moves, mirrored=%s',
    (mirror) => {
      const a = picture(mirror ? 292 : 100, mirror);
      const d = picture(mirror ? 100 : 292, !mirror);
      const leg = { from: a.x, to: a.x + (mirror ? -92 : 92), ms: 600 };
      const target = { from: d.x, to: d.x + (mirror ? 4.3 : -4.3), ms: 1 };
      const o = {
        attacker: { sprite: a, stance: 'up', groundY: a.y },
        target: { sprite: d, stance: 'up', groundY: d.y },
      };
      const running = {
        o,
        legs: [leg],
        target,
        ms: 0,
        metre,
        floor: 400,
        origin: 196,
        entryFloor: { attacker: 400, defender: 400 },
      };
      const camera = { view: { fitNativePair: true }, focus: vi.fn() };
      expect(Reflect.apply(advanceNativeApproach, undefined, [running, 150, camera])).toBe(true);
      expect(a.x).toBeCloseTo(leg.from + (leg.to - leg.from) / 4);
      expect(a.setFrame).toHaveBeenLastCalledWith(walkFrame(1));
      expect(d.setFrame).not.toHaveBeenCalled();
      expect(d.x).toBeCloseTo(target.from + (target.to - target.from) / 4);
      expect(a.flipX).toBe(mirror);
      expect(Reflect.apply(advanceNativeApproach, undefined, [running, 450, camera])).toBe(true);
      expect(a.x).toBeCloseTo(leg.to);
      expect(d.x).toBeCloseTo(target.to);
      expect(Reflect.apply(advanceNativeApproach, undefined, [running, 0, camera])).toBe(false);
      expect(d.setFrame).not.toHaveBeenCalled();
    }
  );

  test('the four walking poses remain reciprocal, measured-sole grounded, relaxed, and bend rather than lock', () => {
    const phases = [0, 1, 2, 3].map(walkFrame);
    expect(GAIT_GYM_FRAMES).toEqual([POSE.WALK_1, POSE.WALK_2, ...phases]);
    const walk = phases.map(poseFor);
    expect(poseFor(POSE.WALK_1)).toEqual(walk[0]);
    expect(poseFor(POSE.WALK_2)).toEqual(walk[2]);
    expect(walk[0].legL).toEqual(walk[2].legR);
    expect(walk[1].legR).toEqual(walk[3].legL);
    expect(walk[0].armL).toEqual(walk[2].armR);
    for (const pose of walk) {
      expect(pose.groundSoles).toBe(true);
      expect(pose.relaxedHands).toBe(true);
      expect(pose.headWatch).toBe(0.12);
      expect(pose.planted).toBeUndefined();
    }
    expect(walk[1].legR[1][0]).toBeLessThan(-0.6);
    expect(walk[3].legL[1][0]).toBeLessThan(-0.6);
    // Running and neutral support paths aren't changed by the new walk-only grounding switch.
    expect(poseFor(POSE.RUN).groundSoles).toBeUndefined();
    expect(poseFor(POSE.STAND).planted).toBe(true);
  });
});
