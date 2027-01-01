import * as THREE from 'three';
import { Poser } from '../../../src/scenes/three/poser';
import { SoleSurface } from '../../../src/scenes/three/soleSurface';
import { poseFor } from '../../../src/scenes/three/poses';
import { walkFrame } from '../../../src/systems/paperDoll';
import type { WalkFrame } from './walk';

// Same cadence as approachNative. Match net forward travel since the sheet cycle itself has no root track.
const STEP_MS = 120;
export function nativeFrames(frames: WalkFrame[]): WalkFrame[] {
  const last = frames.at(-1)!;
  return frames.map(({ seconds }) => ({
    seconds,
    forward: (last.forward * seconds) / last.seconds,
    right: 0,
    pose: poseFor(walkFrame((seconds * 1000) / STEP_MS)),
  }));
}

export function capture(scene: THREE.Group, frames: WalkFrame[]) {
  const holder = new THREE.Group();
  const poser = new Poser(THREE, scene, holder);
  const soles = new SoleSurface(holder);
  const yaw = poseFor(walkFrame(0)).yaw;
  return frames.map(({ seconds, pose, forward, right }) => {
    poser.apply({ ...pose, yaw });
    holder.position.add(new THREE.Vector3(forward, 0, right).applyQuaternion(holder.quaternion));
    holder.updateMatrixWorld(true);
    const point = (bone: string): THREE.Vector3 => poser.at(bone);
    const foot = (side: 'l' | 'r') => {
      const low = soles.low(side);
      if (low === undefined || !Number.isFinite(low)) throw Error('Missing skinned sole ' + side);
      const ankle = point('foot_' + side),
        knee = point('calf_' + side),
        hip = point('thigh_' + side);
      const flexion = THREE.MathUtils.radToDeg(knee.clone().sub(hip).angleTo(ankle.clone().sub(knee)));
      const arm = point('lowerarm_' + side)
        .sub(point('upperarm_' + side))
        .normalize();
      return { low, x: ankle.x, z: ankle.z, flexion, arm: arm.toArray() };
    };
    const pelvis = point('pelvis');
    return { seconds, root: pelvis.toArray(), left: foot('l'), right: foot('r') };
  });
}

export function metrics(rows: ReturnType<typeof capture>, tolerance: number) {
  if (rows.length < 2 || !Number.isFinite(tolerance) || tolerance < 0) throw Error('Invalid sample scope');
  const first = rows[0].root,
    last = rows.at(-1)!.root;
  const side = (name: 'left' | 'right') => {
    const feet = rows.map((r) => r[name]);
    let anchor: (typeof feet)[number] | undefined;
    let contactFrames = 0,
      windows = 0,
      maxDrift = 0,
      maxKneeStep = 0,
      maxArmStep = 0,
      travel = 0;
    for (const [i, f] of feet.entries()) {
      if (i)
        maxArmStep = Math.max(
          maxArmStep,
          THREE.MathUtils.radToDeg(new THREE.Vector3(...f.arm).angleTo(new THREE.Vector3(...feet[i - 1].arm)))
        );
      if (i) maxKneeStep = Math.max(maxKneeStep, Math.abs(f.flexion - feet[i - 1].flexion));
      if (Math.abs(f.low) > tolerance) {
        anchor = undefined;
        continue;
      }
      if (anchor) travel += Math.hypot(f.x - feet[i - 1].x, f.z - feet[i - 1].z);
      else {
        anchor = f;
        windows++;
      }
      contactFrames++;
      maxDrift = Math.max(maxDrift, Math.hypot(f.x - anchor.x, f.z - anchor.z));
    }
    const lows = feet.map((f) => f.low);
    return {
      contactFrames,
      windows,
      maxArmStep,
      meanNearStep: contactFrames > windows ? travel / (contactFrames - windows) : null,
      maxDrift: contactFrames > windows ? maxDrift : null,
      minY: Math.min(...lows),
      maxY: Math.max(...lows),
      maxKneeStep,
    };
  };
  return {
    count: rows.length,
    seconds: rows.at(-1)!.seconds,
    travel: Math.hypot(last[0] - first[0], last[2] - first[2]),
    noContact: rows.filter((r) => Math.abs(r.left.low) > tolerance && Math.abs(r.right.low) > tolerance).length,
    left: side('left'),
    right: side('right'),
  };
}
