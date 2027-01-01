import { describe, expect, it } from 'vitest';
import { POSE } from '../src/systems/paperDoll';
import { poseFor, type Dir, type Pose } from '../src/scenes/three/poses';

// Deterministic guards for the grounded get-up. These do not prove a pose looks good;
// they catch the exact slop that shipped in PR #1007 proof frames 88-90: a frame-number
// collision, intermediate body roll twisting the torso against screen-space limbs,
// limbs folded back on themselves, and poses with no support reaching the mat.
const norm = (d: Dir) => Math.hypot(...d);
const dot = (a: Dir, b: Dir) => (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (norm(a) * norm(b));
const limbs = (p: Pose) => [p.armL, p.armR, p.legL, p.legR];
const SEQUENCES = [
  [POSE.FLAT, POSE.GETUP_ROLL, POSE.GETUP_ELBOW, POSE.GETUP_KNEE, POSE.GETUP_FOOT, POSE.IDLE],
  [POSE.FACE_DOWN, POSE.GETUP_FACE_PUSH, POSE.GETUP_KNEE, POSE.GETUP_HANDS_KNEES, POSE.GETUP_FOOT, POSE.IDLE],
  [POSE.SIDE_DOWN, POSE.GETUP_ELBOW, POSE.GETUP_KNEE, POSE.GETUP_HANDS_KNEES, POSE.GETUP_FOOT, POSE.IDLE],
] as const;
const GETUP = [...new Set(SEQUENCES.flat())];

describe('get-up pose guards', () => {
  it('never reuses a sheet frame number for two poses', () => {
    const values = Object.values(POSE);
    // Ranges (walk/run/breath/tap/ddt/german/suplex) reserve following cells, so only
    // check the named anchors do not collide with each other or the get-up block.
    expect(new Set(values).size).toBe(values.length);
    expect(POSE.UPSIDE_DOWN).toBe(11);
    expect(POSE.SIDE_DOWN).toBe(88);
  });

  it('keeps every get-up pose either fully lying or upright, never half-rolled', () => {
    for (const frame of GETUP) {
      const roll = Math.abs(poseFor(frame).roll ?? 0);
      // Half-roll (old 24/42/48/-58) twists screen-space limbs against the torso.
      expect(roll === 0 || roll >= 76, `frame ${frame} roll ${roll}`).toBe(true);
      expect(poseFor(frame).lift ?? 0).toBe(0);
    }
  });

  it('never folds a limb back on itself', () => {
    for (const frame of GETUP) {
      for (const limb of limbs(poseFor(frame))) {
        expect(dot(limb[0], limb[1]), `frame ${frame}`).toBeGreaterThan(-0.35);
      }
    }
  });

  it('gives every pose a support reaching down or lying flat on the mat', () => {
    for (const frame of GETUP) {
      const pose = poseFor(frame);
      const lying = Math.abs(pose.roll ?? 0) >= 76;
      const support = limbs(pose).some((limb) => limb[1][1] / norm(limb[1]) < -0.75);
      expect(lying || support, `frame ${frame} has no mat support`).toBe(true);
    }
  });

  it('rises monotonically through interpolated samples without limb folds', () => {
    for (const sequence of SEQUENCES) {
      let lastRoll = Infinity;
      for (let i = 0; i < sequence.length - 1; i++) {
        const a = poseFor(sequence[i]);
        const b = poseFor(sequence[i + 1]);
        for (let step = 0; step <= 4; step++) {
          const t = step / 4;
          const roll = Math.abs((a.roll ?? 0) + ((b.roll ?? 0) - (a.roll ?? 0)) * t);
          expect(roll).toBeLessThanOrEqual(lastRoll + 0.001);
          lastRoll = roll;
          for (let limb = 0; limb < 4; limb++) {
            const mix = (x: Dir, y: Dir): Dir => [
              x[0] + (y[0] - x[0]) * t,
              x[1] + (y[1] - x[1]) * t,
              x[2] + (y[2] - x[2]) * t,
            ];
            const upper = mix(limbs(a)[limb][0], limbs(b)[limb][0]);
            const lower = mix(limbs(a)[limb][1], limbs(b)[limb][1]);
            if (norm(upper) > 0.2 && norm(lower) > 0.2) expect(dot(upper, lower)).toBeGreaterThan(-0.6);
          }
        }
      }
    }
  });
});
