import { Skeleton } from '../../../src/scenes/three/fromFile/skeleton';
import { correct, type Goal } from './plant';
import * as THREE from 'three';
import { Poser } from '../../../src/scenes/three/poser';
import { SoleSurface } from '../../../src/scenes/three/soleSurface';
import { poseFor } from '../../../src/scenes/three/poses';
import { walkFrame } from '../../../src/systems/paperDoll';
import type { WalkFrame } from './walk';

// Same cadence as approachNative. Match net forward travel since the sheet cycle itself has no root track.
export const STEP_MS = 120;
export function nativeFrames(frames: WalkFrame[]): WalkFrame[] {
  const last = frames.at(-1)!;
  return frames.map(({ seconds }) => ({
    seconds,
    forward: (last.forward * seconds) / last.seconds,
    right: 0,
    pose: poseFor(walkFrame((seconds * 1000) / STEP_MS)),
  }));
}

export function capture(
  scene: THREE.Group,
  frames: WalkFrame[],
  goals?: { left: (Goal | null)[]; right: (Goal | null)[] },
  draw?: (i: number) => void
) {
  if (goals && [goals.left, goals.right].some((track) => track.length !== frames.length))
    throw Error('Incomplete plant timeline');
  const man = new Skeleton(THREE, scene);
  const holder = man.holder as THREE.Group;
  const poser = new Poser(THREE, scene, holder);
  const soles = new SoleSurface(holder);
  const yaw = poseFor(walkFrame(0)).yaw;
  return frames.map(({ seconds, pose, forward, right }, i) => {
    poser.apply({ ...pose, yaw });
    holder.position.add(new THREE.Vector3(forward, 0, right).applyQuaternion(holder.quaternion));
    holder.updateMatrixWorld(true);
    const leftSolve = goals && correct(man, soles, 'l', goals.left[i]);
    const rightSolve = goals && correct(man, soles, 'r', goals.right[i]);
    draw?.(i);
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
      const ball = point('ball_' + side);
      return { ball: ball.toArray(), low, x: ankle.x, z: ankle.z, flexion, arm: arm.toArray() };
    };
    const pelvis = point('pelvis');
    return {
      ...(goals ? { leftSolve, rightSolve } : {}),
      seconds,
      root: pelvis.toArray(),
      left: foot('l'),
      right: foot('r'),
    };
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

// Compare identical fully weighted windows on the raw and corrected path.
// The ball landmark catches movement hidden by ankle-only locking.
export function compare(
  before: ReturnType<typeof capture>,
  after: ReturnType<typeof capture>,
  goals: { left: (Goal | null)[]; right: (Goal | null)[] }
) {
  if (!before.length || before.length !== after.length || before.some((r, i) => r.seconds !== after[i].seconds))
    throw Error('Mismatched walk samples');
  const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const maxRootError = Math.max(...after.map((f, i) => dist(f.root, before[i].root)));
  const peakRootStep = Math.max(...after.slice(1).map((f, i) => dist(f.root, after[i].root)));
  const failures = after.flatMap((f) => [f.leftSolve, f.rightSolve]).filter((s) => s && s.status !== 'pass').length;
  const stats = (rows: typeof before, side: 'left' | 'right') => {
    let count = 0,
      anchor: (typeof rows)[number]['left'] | undefined;
    let hover = 0,
      ankleDrift = 0,
      ballDrift = 0,
      peakAnkleStep = 0;
    for (const [i, r] of rows.entries()) {
      const f = r[side];
      if (i) peakAnkleStep = Math.max(peakAnkleStep, Math.hypot(f.x - rows[i - 1][side].x, f.z - rows[i - 1][side].z));
      if (goals[side][i]?.weight !== 1) {
        anchor = undefined;
        continue;
      }
      count++;
      anchor ??= f;
      hover = Math.max(hover, f.low);
      ankleDrift = Math.max(ankleDrift, Math.hypot(f.x - anchor.x, f.z - anchor.z));
      ballDrift = Math.max(ballDrift, Math.hypot(f.ball[0] - anchor.ball[0], f.ball[2] - anchor.ball[2]));
    }
    return count ? { count, hover, ankleDrift, ballDrift, peakAnkleStep } : null;
  };
  const pair = (side: 'left' | 'right') => ({ before: stats(before, side), after: stats(after, side) });
  const left = pair('left'),
    right = pair('right');
  return {
    maxRootError,
    peakRootStep,
    failures,
    left,
    right,
    status: failures || maxRootError ? 'fail' : !left.after || !right.after ? 'unknown' : 'measured',
  };
}
