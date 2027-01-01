/** Read-only warning probe using the same named frame, model skeleton and poser as the sheet exporter. */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildRig } from '@neko/rig';
import { Limits } from '@neko/limits';
import { Poser } from '../../../src/scenes/three/poser';
import { poseFor } from '../../../src/scenes/three/poses';
import { matchIdlePose } from '../../../src/scenes/three/matchIdlePose';
import { POSE } from '../../../src/systems/paperDoll';
import { geometryGlb } from '../../moves/physicalModel';

async function run(paths: string[]) {
  if (!paths.length)
    throw Error('Pass the path of at least one source-quality wrestler GLB');
  for (const path of paths) {
    const { scene } = await new GLTFLoader().parseAsync(
      geometryGlb(readFileSync(path)),
      '',
    );
    const holder = new THREE.Group();
    const poser = new Poser(THREE, scene, holder);
    holder.updateMatrixWorld(true);
    const rig = buildRig(scene);
    const limits = new Limits(rig);
    const slots = [
      'left:lowerArm',
      'right:lowerArm',
      'left:lowerLeg',
      'right:lowerLeg',
    ] as const;
    const selected = Object.entries(POSE).filter(([name]) =>
      /^(GETUP_|IDLE$|FLAT$|FACE_DOWN$|SIDE_DOWN$)/.test(name),
    );
    for (const [phase, frame] of selected) {
      poser.apply(matchIdlePose(frame) ?? poseFor(frame));
      const readings = slots.map((slot) => {
        const node = rig.human.get(slot);
        if (node === undefined || !limits.nodes.includes(node))
          return { slot, status: 'unknown' };
        const stop = limits.tooFar(node);
        return stop
          ? {
              slot,
              status: 'warning',
              problem: stop.says,
              excessDegrees: +stop.by.toFixed(2),
            }
          : { slot, status: 'within-range' };
      });
      console.log(JSON.stringify({ model: path, frame, phase, readings }));
    }
  }
}
run(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
