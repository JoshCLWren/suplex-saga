import { describe, expect, it } from 'vitest';
import { neutralSupport } from '../src/data/neutralPoseData';
import {
  checkSolved,
  MIN_TORSO_SINE,
  measureSolved,
  solvedEnvelope,
  torsoFrame,
  type Joints,
} from '../src/systems/guardSkeleton';
import type { Triple } from '../src/systems/guardValidator';
import { MODELS, frames } from '../tools/poses/guardFrames';
import { loadModel } from '../tools/poses/guardModel';

/** A man facing +x, his right towards +z, with his right elbow out and up by `elbow` from the shoulder. */
const man = (elbow: Triple = [0.05, -0.27, 0.1]): Joints => ({
  pelvis: [0, 1, 0],
  neck_01: [0, 1.5, 0],
  upperarm_l: [0, 1.44, -0.19],
  lowerarm_l: [0.05, 1.17, -0.29],
  hand_l: [0.3, 1.1, -0.29],
  upperarm_r: [0, 1.44, 0.19],
  lowerarm_r: [elbow[0], 1.44 + elbow[1], 0.19 + elbow[2]],
  hand_r: [elbow[0] + 0.25, 1.44 + elbow[1] - 0.05, 0.19 + elbow[2]],
});
const moved = (joints: Joints, turn: number, scale: number, by: Triple): Joints =>
  Object.fromEntries(
    Object.entries(joints).map(([name, p]) => {
      if (!p) return [name, p];
      const [x, y, z] = p;
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      return [name, [(x * c + z * s) * scale + by[0], y * scale + by[1], (-x * s + z * c) * scale + by[2]] as Triple];
    })
  );
const envelope = solvedEnvelope([man(), man([0.1, -0.26, 0.08])]);

describe('guard check on a solved skeleton', () => {
  it('derives the torso from actual joints and measures the elbow in it', () => {
    const frame = torsoFrame(man());
    expect(frame.ok).toBe(true);
    if (!frame.ok) return;
    expect(frame.value.up[1]).toBeCloseTo(1);
    expect(frame.value.forward[0]).toBeCloseTo(1);
    expect(frame.value.halfShoulder).toBeCloseTo(0.19);
    const read = measureSolved(man());
    if (!read.ok) throw new Error('expected a reading');
    expect(read.value[1].elbow.up).toBeCloseTo(-0.27 / Math.hypot(0.05, 0.27, 0.1));
  });

  it('gives the same reading wherever the man stands, turned, leaning or bigger', () => {
    const base = measureSolved(man());
    const other = measureSolved(moved(man(), 1.1, 1.3, [4, 0.2, -3]));
    if (!base.ok || !other.ok) throw new Error('expected readings');
    for (const [a, b] of base.value.map((m, i) => [m, other.value[i]] as const)) {
      expect(b.elbow.forward).toBeCloseTo(a.elbow.forward);
      expect(b.elbow.up).toBeCloseTo(a.elbow.up);
      expect(b.elbow.spread).toBeCloseTo(a.elbow.spread);
    }
  });

  it('reads the two sides alike when the man is mirrored', () => {
    const read = measureSolved(man());
    if (!read.ok) throw new Error('expected a reading');
    const [left, right] = read.value;
    expect(left.side).toBe('left');
    expect(left.elbow.spread).toBeGreaterThan(1);
    expect(right.elbow.spread).toBeGreaterThan(1);
  });

  it('judges a neutral guard and allows a raised arm in an intentional context', () => {
    expect(checkSolved(man(), 'neutral', envelope).status).toBe('pass');
    const winged = man([0.02, 0.03, 0.29]);
    expect(checkSolved(winged, 'neutral', envelope).status).toBe('fail');
    expect(checkSolved(winged, 'block', envelope).status).toBe('allowed');
  });

  describe('missing or degenerate geometry is unknown, never a pass', () => {
    const unknown = (joints: Joints, context: 'neutral' | 'strike' | 'unknown' = 'neutral') => {
      const verdict = checkSolved(joints, context, envelope);
      expect(verdict.status).toBe('unknown');
      return verdict.status === 'unknown' ? verdict.reasons.join(' ') : '';
    };

    it('a missing joint', () => {
      expect(unknown({ ...man(), pelvis: undefined })).toMatch(/pelvis is missing/);
      expect(unknown({ ...man(), hand_r: undefined })).toMatch(/right arm.*hand_r/);
      expect(unknown({ ...man(), lowerarm_l: undefined }, 'strike')).toMatch(/left arm.*lowerarm_l/);
    });

    it('a joint that is not a number', () => {
      expect(unknown({ ...man(), neck_01: [0, Number.NaN, 0] })).toMatch(/neck_01/);
      expect(unknown({ ...man(), lowerarm_r: [Infinity, 0, 0] }, 'unknown')).toMatch(/lowerarm_r/);
    });

    it('shoulders or spine collapsed to a point', () => {
      expect(unknown({ ...man(), upperarm_r: [0, 1.44, -0.19] })).toMatch(/shoulder joints are at the same place/);
      expect(unknown({ ...man(), neck_01: [0, 1, 0] })).toMatch(/pelvis and neck are at the same place/);
    });

    it('spine and shoulder line that are nearly one line', () => {
      const lying = {
        ...man(),
        upperarm_l: [0, 1.4, 0] as Triple,
        upperarm_r: [0, 1.5, 0.05 * MIN_TORSO_SINE] as Triple,
      };
      expect(unknown(lying)).toMatch(/nearly parallel/);
    });

    it('an arm bone collapsed to a point', () => {
      const shoulder = man().upperarm_r as Triple;
      expect(unknown({ ...man(), lowerarm_r: shoulder })).toMatch(/right arm: a bone has collapsed/);
    });

    it('an approved guard that cannot be solved leaves a neutral verdict unknown', () => {
      const none = solvedEnvelope([{ ...man(), pelvis: undefined }]);
      expect(none.ok).toBe(false);
      const verdict = checkSolved(man(), 'neutral', none);
      expect(verdict.status).toBe('unknown');
      expect(solvedEnvelope([]).ok).toBe(false);
    });
  });
});

describe('guard check on the real Kojiro, Tane and Lazaro skeletons', () => {
  it.each(MODELS)(
    '%s: solved idle is measurable and passes, the fixture wing fails, raised arms are allowed',
    async (id) => {
      const model = await loadModel(id);
      const list = frames();
      const solved = new Map(list.map((f) => [f.name, model.pose(f.pose)]));
      const reference = solvedEnvelope(list.filter((f) => f.approved).map((f) => solved.get(f.name)!));
      expect(reference.ok).toBe(true);
      for (const f of list) {
        const verdict = checkSolved(solved.get(f.name)!, f.context, reference);
        expect(verdict.status, `${id} ${f.name} must not be unknown`).not.toBe('unknown');
      }
      const status = (name: string) =>
        checkSolved(solved.get(name)!, list.find((f) => f.name === name)!.context, reference).status;
      for (const f of list.filter((f) => f.approved)) expect(status(f.name)).toBe('pass');
      expect(status('fixture-normal-guard')).toBe('pass');
      expect(status('fixture-chicken-wing')).toBe('fail');
      expect(status('fixture-raised-on-purpose')).toBe('allowed');
      // The frame is the real torso: at idle it stands nearly upright, so up is near the model's own up.
      const frame = torsoFrame(solved.get('idle')!);
      if (!frame.ok) throw new Error('idle torso is unknown');
      expect(frame.value.up[1]).toBeGreaterThan(Math.cos(((neutralSupport.idle.lean + 8) * Math.PI) / 180));
    },
    60_000
  );
});
