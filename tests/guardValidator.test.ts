import { describe, expect, it } from 'vitest';
import { neutralSupport } from '../src/data/neutralPoseData';
import { approvedGuard, approvedGuardEnvelope } from '../src/systems/guardReference';
import {
  checkGuard,
  envelopeFrom,
  GUARD_CONTEXTS,
  measureGuard,
  proportionsFromRig,
  referenceProblems,
  type ArmProportions,
} from '../src/systems/guardValidator';
import { matchIdlePose, MATCH_IDLE_FRAMES } from '../src/scenes/three/matchIdlePose';
import { chickenWing, normalGuard, oneWing, raisedOnPurpose } from './support/guardFixtures';
import { rig } from './support/rig';

const bodyOf = (size = 1): ArmProportions => {
  const man = rig(size);
  return proportionsFromRig((bone) => man.at(bone));
};
const body = bodyOf();
const envelope = approvedGuardEnvelope(body);

describe('neutral guard validator', () => {
  it('reads arm proportions from the existing rig, scaled with the man', () => {
    expect(body.upper).toBeCloseTo(0.29);
    expect(bodyOf(1.2).upper).toBeCloseTo(0.29 * 1.2);
  });

  it('passes the approved guard and every breathing frame of it', () => {
    for (const pose of approvedGuard()) expect(checkGuard(pose, 'neutral', envelope, body).status).toBe('pass');
    for (const frame of MATCH_IDLE_FRAMES) {
      const pose = matchIdlePose(frame);
      if (!pose) continue;
      expect(checkGuard(pose, 'neutral', envelope, body).status, `frame ${frame}`).toBe('pass');
    }
  });

  it('passes a normal guard that is not the approved pose', () => {
    expect(checkGuard(normalGuard, 'neutral', envelope, body).status).toBe('pass');
  });

  it('rejects the chicken-wing fixture and names the measured elbow', () => {
    const verdict = checkGuard(chickenWing, 'neutral', envelope, body);
    expect(verdict.status).toBe('fail');
    if (verdict.status !== 'fail') return;
    const axes = new Set(verdict.breaches.map((b) => b.axis));
    expect(axes).toEqual(new Set(['up', 'spread']));
    expect(new Set(verdict.breaches.map((b) => b.side))).toEqual(new Set(['left', 'right']));
    const [left] = verdict.measurements;
    expect(left.elbow.up).toBeGreaterThan(0);
    expect(left.shoulderAngle).toBeGreaterThan(80);
    expect(left.elbowAngle).toBeGreaterThan(0);
  });

  it('misses by a wide margin, not a hair: several times the tolerance', () => {
    const verdict = checkGuard(chickenWing, 'neutral', envelope, body);
    if (verdict.status !== 'fail') throw new Error('expected a failure');
    for (const b of verdict.breaches)
      expect(Math.abs(b.value - (b.value > b.max ? b.max : b.min))).toBeGreaterThan(0.3);
  });

  it('judges either side alone', () => {
    const verdict = checkGuard(oneWing, 'neutral', envelope, body);
    expect(verdict.status).toBe('fail');
    if (verdict.status === 'fail') expect(new Set(verdict.breaches.map((b) => b.side))).toEqual(new Set(['right']));
  });

  it('gives the same answer for any wearer size, and for longer or shorter arms', () => {
    for (const size of [0.85, 1.2]) {
      const sized = bodyOf(size);
      expect(measureGuard(chickenWing, sized).map((m) => m.elbow)).toEqual(
        measureGuard(chickenWing, body).map((m) => m.elbow)
      );
      expect(checkGuard(neutralSupport.idle, 'neutral', approvedGuardEnvelope(sized), sized).status).toBe('pass');
      expect(checkGuard(chickenWing, 'neutral', approvedGuardEnvelope(sized), sized).status).toBe('fail');
    }
    const longArms: ArmProportions = { upper: 0.34, fore: 0.3, halfShoulder: 0.19 };
    expect(checkGuard(normalGuard, 'neutral', approvedGuardEnvelope(longArms), longArms).status).toBe('pass');
    expect(checkGuard(chickenWing, 'neutral', approvedGuardEnvelope(longArms), longArms).status).toBe('fail');
  });

  it('measures against the torso: the same arms on a more leaning trunk are not the same elbow', () => {
    const upright = measureGuard({ ...neutralSupport.idle, lean: 0 }, body)[1].elbow;
    const leaning = measureGuard({ ...neutralSupport.idle, lean: 30 }, body)[1].elbow;
    expect(leaning.forward).toBeGreaterThan(upright.forward + 0.3);
    expect(leaning.spread).toBeCloseTo(upright.spread);
  });

  it('allows raised arms where a move means them, and only measures an unknown context', () => {
    expect(checkGuard(raisedOnPurpose, 'neutral', envelope, body).status).toBe('fail');
    for (const context of GUARD_CONTEXTS.filter((c) => c !== 'neutral')) {
      const verdict = checkGuard(raisedOnPurpose, context, envelope, body);
      expect(verdict.status, context).toBe('allowed');
      expect(verdict.measurements).toHaveLength(2);
      if (verdict.status === 'allowed') expect(verdict.reason.length).toBeGreaterThan(0);
    }
    const unknown = checkGuard(chickenWing, 'unknown', envelope, body);
    expect(unknown.status === 'allowed' && unknown.reason).toMatch(/not judged/);
  });

  it('builds its envelope from approved poses only, so it is not a global angle', () => {
    const tight = envelopeFrom([neutralSupport.idle], body, 0);
    const [left] = measureGuard(neutralSupport.idle, body);
    expect(tight.up.min).toBeLessThanOrEqual(left.elbow.up);
    expect(tight.up.max).toBeGreaterThanOrEqual(left.elbow.up);
    expect(() => envelopeFrom([], body)).toThrow();
  });

  it('reports an approved pose that breaks the reference instead of widening it', () => {
    const problems = referenceProblems(
      { idle: neutralSupport.idle, stand: neutralSupport.stand, exhausted: neutralSupport.exhausted },
      envelope,
      body
    );
    expect(problems.some((p) => p.includes('idle'))).toBe(false);
    expect(problems.some((p) => p.includes('stand'))).toBe(false);
    // Exhausted hangs its arms in model space while the trunk leans 22 degrees, so its elbows swing forward of the torso.
    expect(problems.some((p) => p.includes('approved pose exhausted') && p.includes('forward'))).toBe(true);
  });

  it('leaves the approved poses as data untouched', () => {
    const before = JSON.stringify(neutralSupport);
    checkGuard(chickenWing, 'neutral', envelope, body);
    expect(JSON.stringify(neutralSupport)).toBe(before);
  });
});
