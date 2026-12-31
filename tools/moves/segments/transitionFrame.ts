import type { Man, Target } from '../../../src/data/moveFile/body';
import type { Pose } from '../../../src/data/moveFile/move';
import type { Role } from '../../../src/data/moveFile/sample';
import { about, add, length, scale, sub, turn, type Vec } from '../../../src/data/moveFile/vec';
import { worldPoint } from '../../../src/scenes/three/fromFile/pose';
import type { RigidAlignment, TransitionGeometry } from './transitionTypes';

export const roles: readonly Role[] = ['attacker', 'defender'];
export const limbs = ['leftHand', 'rightHand', 'leftFoot', 'rightFoot'] as const;
export const feet = ['leftFoot', 'rightFoot'] as const;
export const hands = ['leftHand', 'rightHand'] as const;
export const identity: RigidAlignment = { yaw: 0, translation: [0, 0, 0] };
const tidy = (x: number) => (Math.abs(x) < 1e-10 ? 0 : x);
const horizontal = ([x, , z]: Vec): Vec => [x, 0, z];
export function spot(p: Man['hips'], who: Role, g: TransitionGeometry): Vec {
  return worldPoint(p, g.corner, g.spread, g.height[who]);
}
export function rotate(v: Vec, yaw: number): Vec {
  return yaw === 0 ? v : turn(about([0, 1, 0], -yaw), v);
}
export function displacement(a: Vec, b: Vec): number {
  return length(sub(a, b));
}
const degrees = (v: Vec) => (Math.atan2(v[2], v[0]) * 180) / Math.PI;
const wrapped = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

/** Fit one rigid horizontal transform, never individual actor translations or scaling. */
export function fitFrame(exit: Pose, entry: Pose, g: TransitionGeometry): RigidAlignment | undefined {
  const ends = roles.map((who) => horizontal(spot(exit[who].hips, who, g)));
  const starts = roles.map((who) => horizontal(spot(entry[who].hips, who, g)));
  const lineEnd = sub(ends[1], ends[0]),
    lineStart = sub(starts[1], starts[0]);
  if (length(lineEnd) < 0.15 || length(lineStart) < 0.15) return undefined;
  const yaw = tidy(wrapped(degrees(lineEnd) - degrees(lineStart)));
  const midpoint = (a: Vec, b: Vec) => scale(add(a, b), 0.5);
  const delta = sub(midpoint(ends[0], ends[1]), rotate(midpoint(starts[0], starts[1]), yaw));
  return { yaw, translation: [tidy(delta[0]), 0, tidy(delta[2])] };
}

export function isIdentity(a: RigidAlignment): boolean {
  return a.yaw === 0 && length(a.translation) === 0;
}
export function ringBound(pose: Pose): boolean {
  return roles.some(
    (who) =>
      pose[who].hips.from === 'corner' ||
      limbs.some((limb) => {
        const t = pose[who][limb].target;
        return t.kind === 'ring' || (t.kind === 'space' && t.from === 'corner');
      })
  );
}
function transformPoint(p: Man['hips'], a: RigidAlignment, g: TransitionGeometry): Man['hips'] {
  if (p.from !== 'start') throw Error('Cannot rebase a corner-relative anchor.');
  const v = add(rotate([p.forward * g.spread, 0, p.right * g.spread], a.yaw), a.translation);
  return { ...p, forward: tidy(v[0] / g.spread), right: tidy(v[2] / g.spread) };
}
function transformTarget(t: Target, a: RigidAlignment, g: TransitionGeometry): Target {
  if (t.kind === 'space') return { kind: 'space', ...transformPoint(t, a, g) };
  if (t.kind === 'ring') throw Error('Cannot rebase a ring anchor.');
  return structuredClone(t); // Body-local grip offsets and local elbow/palm/knee axes are not world positions.
}

/** Rigidly re-express all incoming keys. Never change pitch, roll, timing, local articulation or relative geometry. */
export function alignPose(pose: Pose, a: RigidAlignment, g: TransitionGeometry): Pose {
  const out = structuredClone(pose);
  if (isIdentity(a)) return out;
  for (const who of roles) {
    const man = out[who];
    man.hips = transformPoint(man.hips, a, g);
    man.facing += a.yaw;
    for (const limb of limbs) man[limb].target = transformTarget(man[limb].target, a, g);
  }
  return out;
}

/** Stable object comparison without order dependence, also safe for browser consumers. */
function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value !== null && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, v]) => [k, stable(v)])
    );
  return value;
}
export const same = (a: unknown, b: unknown): boolean => JSON.stringify(stable(a)) === JSON.stringify(stable(b));
