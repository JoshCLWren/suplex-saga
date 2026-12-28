// Non-move match beats use the existing animated 3D bodies and approved clips.
// No new assets, 2D sprites or game-rule decisions.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { FLOOR_Y, MAT } from './matchRing';
import type { WrestlerMotion } from './matchMotion';

export type PresentationKind =
  'pin' | 'pin-release' | 'throw' | 'throw-launch' | 'throw-held' | 'outside' | 'run-in-hit';
export interface Fighter {
  root: any;
  motion: WrestlerMotion;
  bones: any[];
  outside: boolean;
  travel?: {
    from: [number, number, number];
    to: [number, number, number];
    elapsed: number;
    duration: number;
    arc: number;
  };
}

export function travelTo(man: Fighter, x: number, y: number, z: number, duration: number, arc = 0): void {
  man.travel = {
    from: [man.root.position.x, man.root.position.y, man.root.position.z],
    to: [x, y, z],
    elapsed: 0,
    duration,
    arc,
  };
}

export function stepTravel(man: Fighter, dt: number): void {
  const motion = man.travel;
  if (!motion) return;
  motion.elapsed += dt;
  const t = Math.min(1, motion.elapsed / motion.duration);
  const eased = t * t * (3 - 2 * t);
  const [x, y, z] = motion.from.map((n, i) => n + (motion.to[i] - n) * eased);
  man.root.position.set(x, y + Math.sin(t * Math.PI) * motion.arc, z);
  if (t === 1) man.travel = undefined;
}

// The existing heave moves the grip to the ropes and carries the fall across the apron.
export function beginThrow(men: Fighter[], clips: Record<string, any>, player: boolean, now: number): void {
  const direction = player ? 1 : -1;
  for (const [i, man] of men.entries()) {
    const clip = clips[(i === 0) === player ? 'body_slam_A' : 'body_slam_B'];
    man.travel = undefined;
    man.motion.prepare(clip, 0.4, 0.4).start({ direction, x: 0, z: 0 }, now, 200);
    travelTo(man, direction * (MAT / 2 - 0.6), 0, 0, 0.8);
  }
}

export function launchThrow(
  man: Fighter,
  foe: Fighter,
  clips: Record<string, any>,
  player: boolean,
  thrown: boolean,
  now: number
): void {
  const direction = player ? 1 : -1;
  man.travel = undefined;
  man.motion.event(clips.Punch_Jab, direction, now, 0, 110);
  if (thrown) {
    foe.motion.event(clips.Death01, -direction, now, FLOOR_Y, 100, 4);
    travelTo(foe, direction * (MAT / 2 + 0.62), FLOOR_Y + 0.093, 0, 0.5, 0.9);
  } else {
    foe.motion.event(clips.Hit_Chest, -direction, now, 0, 100);
    travelTo(foe, direction * (MAT / 2 - 0.45), 0, 0, 0.45, 0.22);
  }
}
