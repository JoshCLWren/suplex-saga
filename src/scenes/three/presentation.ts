// Non-move match beats use the existing animated 3D bodies and approved clips.
// No new assets, 2D sprites or game-rule decisions.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { FLOOR_Y, MAT } from './matchRing';
import { HOME_X, MOVE_SHIFT_X } from './moveFrames';

export type PresentationKind =
  'pin' | 'pin-release' | 'throw' | 'throw-launch' | 'throw-held' | 'outside' | 'run-in-hit';
export interface Fighter {
  root: any;
  mixer: any;
  idle: any;
  bones: any[];
  down: boolean;
  wasDown: boolean;
  riseUntil: number;
  outside: boolean;
  travel?: {
    from: [number, number, number];
    to: [number, number, number];
    elapsed: number;
    duration: number;
    arc: number;
  };
}

export function home(man: Fighter, player: boolean): void {
  man.travel = undefined;
  const side = player ? -1 : 1;
  man.root.position.set(side * (man.outside ? MAT / 2 + 0.62 : HOME_X), man.outside ? FLOOR_Y : 0, 0);
  man.root.rotation.set(0, player ? 0 : Math.PI, 0);
}

export function actionAt(THREE: any, man: Fighter, clip: any, time?: number): void {
  man.mixer.stopAllAction();
  if (!clip) {
    man.idle?.reset().play();
    return;
  }
  const action = man.mixer.clipAction(clip);
  action.reset().setLoop(THREE.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  if (time !== undefined) {
    action.time = Math.max(0, Math.min(time, action.getClip().duration - 0.001));
    action.paused = true;
  }
  man.mixer.update(0);
}

export function pairPose(
  THREE: any,
  men: Fighter[],
  clips: Record<string, any>,
  id: string,
  player: boolean,
  time?: number
): number {
  const a = clips[id + '_A'];
  const b = clips[id + '_B'];
  if (!a || !b) return 0;
  const sign = player ? 1 : -1;
  for (let i = 0; i < men.length; i++) {
    const man = men[i];
    man.root.position.set(sign * (MOVE_SHIFT_X[id] ?? 0), 0, 0);
    man.root.rotation.set(0, player ? 0 : Math.PI, 0);
    actionAt(THREE, man, (i === 0) === player ? a : b, time);
  }
  return Math.max(a.duration, b.duration);
}

export function pinCover(THREE: any, men: Fighter[], clips: Record<string, any>, player: boolean): boolean {
  // The approved splash has a chest-to-chest grounded cover at frame 57.
  // Freeze the genuine, aligned pair rather than laying two unrelated idle bodies on top of one another.
  return pairPose(THREE, men, clips, 'top_rope_splash', player, 57 / 30) > 0;
}

function travelTo(man: Fighter, x: number, y: number, z: number, duration: number, arc = 0): void {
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

// Use the opening grip of an existing approved pair to stage the heave near the ropes.
// Only the event's world-space placement is being animated; clip architecture is unchanged.
export function beginThrow(THREE: any, men: Fighter[], clips: Record<string, any>, player: boolean): void {
  pairPose(THREE, men, clips, 'body_slam', player, 0.4);
  const direction = player ? 1 : -1;
  for (const man of men) travelTo(man, man.root.position.x + direction * (MAT / 2 - 0.6), 0, 0, 0.8);
}

export function launchThrow(
  THREE: any,
  man: Fighter,
  foe: Fighter,
  clips: Record<string, any>,
  player: boolean,
  thrown: boolean
): void {
  const direction = player ? 1 : -1;
  man.travel = undefined;
  actionAt(THREE, man, clips.Punch_Jab);
  if (thrown) {
    // The receiver's existing fall clip crosses the ring edge onto the ringside floor.
    actionAt(THREE, foe, clips.Death01);
    travelTo(foe, direction * (MAT / 2 + 0.62), FLOOR_Y, 0, 0.5, 0.9);
  } else {
    actionAt(THREE, foe, clips.Hit_Chest);
    travelTo(foe, direction * (MAT / 2 - 0.45), 0, 0, 0.45, 0.22);
  }
}

export function finishThrow(THREE: any, man: Fighter, foe: Fighter, clips: Record<string, any>, player: boolean): void {
  foe.outside = true;
  foe.down = true;
  home(foe, !player);
  actionAt(THREE, foe, clips.Death01, clips.Death01?.duration ?? 0);
  home(man, player);
  man.mixer.stopAllAction();
  man.idle?.reset().play();
}
