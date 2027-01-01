import * as THREE from 'three';
import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseGeometryGlb } from '../tools/moves/physicalModel';
import { sourceQualityModel } from '../src/data/sourceQualityModels';
import { neutralSupport } from '../src/data/neutralPoseData';
import { Poser } from '../src/scenes/three/poser';
import { SoleSurface } from '../src/scenes/three/soleSurface';
import { candidatePhase, idleCandidateSample, PlantedIdleCandidate } from '../src/scenes/three/idleCandidate';

test('four-cell preview preserves the approved guard and longer breathing cycle', () => {
  for (let i = 0; i < 4; i++) {
    const phase = candidatePhase(i * 400),
      sample = idleCandidateSample(phase);
    expect(sample.pose.legL).toEqual(neutralSupport.idle.legL);
    expect(sample.pose.legR).toEqual(neutralSupport.idle.legR);
    expect(sample.pose.yaw).toBe(neutralSupport.idle.yaw);
    expect(sample.pose.tilt).toBeUndefined();
    expect(sample.pose.lean).toBe(neutralSupport.idle.lean);
    expect(sample.pose.planted).toBe(true);
    expect(Math.abs(sample.chestDegrees)).toBeLessThan(1.5);
  }
  expect(candidatePhase(1600)).toBe(0);
});
test.each(['kojiro-sakamoto', 'tane-whakatau'])(
  'actual %s geometry preserves planted ankles, sole contacts and knee direction through all candidate poses',
  async (id) => {
    const root = await parseGeometryGlb(readFileSync(sourceQualityModel(id)!.model)),
      holder = new THREE.Group();
    const poser = new Poser(THREE, root, holder),
      candidate = new PlantedIdleCandidate(poser),
      soles = new SoleSurface(holder);
    poser.apply(neutralSupport.idle);
    const anchors = ['l', 'r'].map((side) => {
      const foot = holder.getObjectByName('foot_' + side)!;
      return {
        side,
        at: poser.at('foot_' + side) as THREE.Vector3,
        orientation: foot.getWorldQuaternion(new THREE.Quaternion()),
        low: soles.low(side as 'l' | 'r')!,
        knee: (poser.at('calf_' + side) as THREE.Vector3).sub(poser.at('thigh_' + side)).normalize(),
      };
    });
    const neutralPelvis = poser.at('pelvis') as THREE.Vector3;
    for (const tired of [false, true])
      for (let i = 0; i < 4; i++) {
        expect(candidate.apply(candidatePhase(i * (tired ? 300 : 400), tired), tired)).toBe(true);
        for (const a of anchors) {
          const foot = holder.getObjectByName('foot_' + a.side)!;
          expect((poser.at('foot_' + a.side) as THREE.Vector3).distanceTo(a.at)).toBeLessThan(0.0001);
          expect(Math.abs(foot.getWorldQuaternion(new THREE.Quaternion()).dot(a.orientation))).toBeGreaterThan(
            0.999999
          );
          // Mixed ankle/shin skin weights can change the lowest vertex by a fraction
          // of a millimetre despite an exact rigid ankle and boot orientation.
          expect(Math.abs(soles.low(a.side as 'l' | 'r')! - a.low)).toBeLessThan(0.00025);
          const knee = (poser.at('calf_' + a.side) as THREE.Vector3).sub(poser.at('thigh_' + a.side)).normalize();
          expect(knee.dot(a.knee)).toBeGreaterThan(0.98);
        }
        expect((poser.at('pelvis') as THREE.Vector3).distanceTo(neutralPelvis)).toBeLessThan(0.024);
        expect(holder.scale.toArray()).toEqual([1, 1, 1]);
      }
  }
);
