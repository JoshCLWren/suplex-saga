import type { Role } from '../../src/data/moveFile/sample';
import { cross, dot, mix, type Vec } from '../../src/data/moveFile/vec';
import type { Men } from '../../src/scenes/three/fromFile/pose';
import { partAt } from '../../src/scenes/three/fromFile/parts';
import { surfaceProfile } from '../../src/scenes/three/fromFile/modelFit';
import { bodyCapsules } from '../../src/scenes/three/fromFile/capsules';
import type { Handle } from './editorEdit';
import { type cameraAxes, project } from './editorView';

export type BodyHandle = Handle | 'leftElbow' | 'rightElbow' | 'leftKnee' | 'rightKnee' | 'head' | 'chest';
export interface BodyTarget {
  who: Role;
  part: BodyHandle;
  world: Vec;
}
export type PickTarget = BodyTarget & { start: Vec; end: Vec; radius: number };

export function pointHandle(part: BodyHandle): part is Handle {
  return part === 'hips' || part === 'leftHand' || part === 'rightHand' || part === 'leftFoot' || part === 'rightFoot';
}
const parts = {
  hips: 'hips',
  leftHand: 'left_hand',
  rightHand: 'right_hand',
  leftFoot: 'left_foot',
  rightFoot: 'right_foot',
  leftElbow: 'left_elbow',
  rightElbow: 'right_elbow',
  leftKnee: 'left_knee',
  rightKnee: 'right_knee',
  head: 'head',
  chest: 'chest',
} satisfies Record<BodyHandle, Parameters<typeof partAt>[1]>;
export function bodyTargets(men: Men): PickTarget[] {
  const rows: PickTarget[] = [];
  for (const who of ['attacker', 'defender'] as const) {
    const man = men[who];
    const add = (part: BodyHandle, a: Vec, b: Vec, radius: number) =>
      rows.push({ who, part, world: partAt(man, parts[part], [0, 0, 0]), start: a, end: b, radius });
    for (const cap of bodyCapsules(who, man, surfaceProfile(man))) {
      const { part, start, end, radius } = cap;
      if (part === 'head' || part === 'neck') add('head', start, end, radius);
      else if (part === 'chest' || part === 'belly') add('chest', start, end, radius);
      else if (part === 'hips') add('hips', start, end, radius);
      else {
        const left = part.startsWith('left_');
        if (part.endsWith('_hand')) add(left ? 'leftHand' : 'rightHand', start, end, radius);
        else if (part.endsWith('_foot')) add(left ? 'leftFoot' : 'rightFoot', start, end, radius);
        else if (part.endsWith('_upper_arm') || part.endsWith('_forearm'))
          add(left ? 'leftElbow' : 'rightElbow', start, end, radius);
        else if (part.endsWith('_thigh') || part.endsWith('_shin'))
          add(left ? 'leftKnee' : 'rightKnee', start, end, radius);
      }
    }
  }
  return rows;
}
/** Dots stay independently selectable even when projected limbs overlap. */
export function uniqueTargets(targets: readonly PickTarget[]): BodyTarget[] {
  return [...new Map(targets.map((t) => [t.who + ':' + t.part, t])).values()];
}
/** Orthographic capsule picking, selecting the front-most envelope at the pointer, with a small touch margin. */
export function pickBody(
  targets: readonly PickTarget[],
  axes: ReturnType<typeof cameraAxes>,
  w: number,
  h: number,
  x: number,
  y: number
): BodyTarget | undefined {
  let best: { t: PickTarget; depth: number; distance: number } | undefined;
  for (const t of targets) {
    const [ax, ay] = project(t.start, axes, w, h),
      [bx, by] = project(t.end, axes, w, h);
    const dx = bx - ax,
      dy = by - ay,
      den = dx * dx + dy * dy;
    const share = den ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / den)) : 0;
    const distance = Math.hypot(x - ax - dx * share, y - ay - dy * share);
    const radius = (t.radius * h) / (2 * axes.half);
    if (distance > radius + 4) continue;
    const depth = dot(mix(t.start, t.end, share), cross(axes.right, axes.up)) + t.radius;
    if (!best || depth > best.depth + 0.02 || (Math.abs(depth - best.depth) <= 0.02 && distance < best.distance))
      best = { t, depth, distance };
  }
  return best?.t;
}
