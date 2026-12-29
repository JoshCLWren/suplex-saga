import type { Man } from '../../src/data/moveFile/body';
import type { Move } from '../../src/data/moveFile/move';
import {
  add,
  cross,
  dot,
  inverse,
  length,
  scale,
  sub,
  turn,
  unit,
  about,
  type Quat,
  type Vec,
} from '../../src/data/moveFile/vec';
import type { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import { blendPointEdit, editMan, type BlendRange, type TurnChannel, turnEdit } from './editorBlend';
import { dragPoint, locked, selectionAt, type Scale, type Selection } from './editorEdit';
import { dragTargetWorld } from './editorDragTarget';
import { pointHandle, type BodyTarget } from './editorPicking';
import { dragWorld, type cameraAxes } from './editorView';

type Axes = ReturnType<typeof cameraAxes>;
type Direction = { forward: number; up: number; right: number };
const direction = (v: Vec): Direction => ({ forward: v[0], up: v[1], right: v[2] });
const vec = (v: Direction): Vec => [v.forward, v.up, v.right];
type Operation =
  | { kind: 'point'; target: Vec; scale: Scale; release: boolean }
  | { kind: 'pole'; origin: Vec; frame: Quat; limb: 'leftHand' | 'rightHand' | 'leftFoot' | 'rightFoot'; start: Vec }
  | { kind: 'palm'; limb: 'leftHand' | 'rightHand'; axis: Vec; frame: Quat; normal: Vec }
  | { kind: 'turn'; horizontal: TurnChannel; vertical: TurnChannel; bend?: { axis: Vec; pivot: Vec }[] };
export interface Gesture {
  original: Move;
  selected: Selection;
  target: BodyTarget;
  axes: Axes;
  height: number;
  range: BlendRange;
  operation: Operation;
}
export function beginManipulation(
  original: Move,
  selected: Selection,
  target: BodyTarget,
  man: Skeleton,
  axes: Axes,
  height: number,
  range: BlendRange,
  fit: Scale,
  turning: boolean
): Gesture {
  const part = target.part,
    authored = selectionAt(original, selected).man;
  let operation: Operation;
  if (turning && (part === 'leftHand' || part === 'rightHand')) {
    const side = part === 'leftHand' ? 'l' : 'r';
    const frame = man.turned('spine_03');
    const axis = unit(sub(man.at('middle_01_' + side), man.at('hand_' + side)));
    const normal = authored[part].palm
      ? turn(frame, vec(authored[part].palm))
      : turn(man.turned('hand_' + side), [0, -1, 0]);
    operation = { kind: 'palm', limb: part, axis, frame, normal };
  } else if (part === 'head') operation = { kind: 'turn', horizontal: 'head.turn', vertical: 'head.nod' };
  else if (part === 'chest') {
    const local = man.turned('pelvis'),
      pivot = man.at('pelvis');
    operation = {
      kind: 'turn',
      horizontal: turning ? 'chest.twist' : 'chest.side',
      vertical: 'chest.bend',
      bend: turning
        ? undefined
        : [
            { axis: turn(local, [1, 0, 0]), pivot },
            { axis: turn(local, [0, 0, -1]), pivot },
          ],
    };
  } else if (part === 'hips' && turning) operation = { kind: 'turn', horizontal: 'facing', vertical: 'pitch' };
  else if (pointHandle(part))
    operation = {
      kind: 'point',
      target: dragTargetWorld(original, authored, part, fit.spread, fit.height, target.world),
      scale: fit,
      release: locked(authored, part),
    };
  else {
    const left = part.startsWith('left'),
      arm = part.endsWith('Elbow'),
      side = left ? 'l' : 'r';
    const limb = arm ? (left ? 'leftHand' : 'rightHand') : left ? 'leftFoot' : 'rightFoot';
    const origin = man.at((arm ? 'upperarm_' : 'thigh_') + side);
    operation = { kind: 'pole', origin, frame: man.turned(arm ? 'spine_03' : 'pelvis'), limb, start: target.world };
  }
  return { original, selected, target, axes, height, range, operation };
}
function angleChannel(g: Gesture, move: Move, channel: TurnChannel, delta: number): Move {
  return Math.abs(delta) > 1e-7 ? turnEdit(move, g.selected, channel, delta, g.range) : move;
}
export function previewManipulation(g: Gesture, dx: number, dy: number): Move {
  const { original, selected, operation: o } = g;
  if (Math.hypot(dx, dy) < 3) return original;
  const delta = sub(dragWorld(g.target.world, g.axes, dx, dy, g.height), g.target.world);
  if (o.kind === 'point') {
    const direct = dragPoint(original, selected, add(o.target, delta), o.scale, o.release);
    return blendPointEdit(original, direct, selected, g.range);
  }
  if (o.kind === 'turn') {
    if (o.bend) {
      // Screen-space least squares for the two anatomical bend axes. At side-on/edge-on singularity
      // use the axis that can actually move the picked chest towards the pointer.
      const tangents = o.bend.map((b) => cross(b.axis, sub(g.target.world, b.pivot)));
      const [a, b] = tangents.map((t) => [dot(t, g.axes.right), dot(t, g.axes.up)]);
      const [r, u] = [dot(delta, g.axes.right), dot(delta, g.axes.up)];
      const den = a[0] * b[1] - a[1] * b[0],
        at = a[0] ** 2 + a[1] ** 2,
        bt = b[0] ** 2 + b[1] ** 2;
      let h = 0,
        v = 0;
      if (Math.abs(den) > 0.01) {
        h = (r * b[1] - u * b[0]) / den;
        v = (u * a[0] - r * a[1]) / den;
      } else if (at >= bt && at > 1e-6) h = (r * a[0] + u * a[1]) / at;
      else if (bt > 1e-6) v = (r * b[0] + u * b[1]) / bt;
      const deg = (rad: number) => Math.max(-180, Math.min(180, (rad * 180) / Math.PI));
      return angleChannel(g, angleChannel(g, original, o.horizontal, deg(h)), o.vertical, deg(v));
    }
    const degrees = 180 / (Math.max(1, g.height) * 0.75);
    return angleChannel(g, angleChannel(g, original, o.horizontal, dx * degrees), o.vertical, dy * degrees);
  }
  const change = (man: Man, w: number) => {
    if (o.kind === 'palm') {
      const before = man[o.limb].palm;
      const start = before ? turn(o.frame, vec(before)) : o.normal;
      const degrees = (((dx - dy) * 180) / Math.max(1, g.height)) * w;
      man[o.limb].palm = direction(unit(turn(inverse(o.frame), turn(about(o.axis, degrees), start))));
    } else {
      const current = o.limb === 'leftHand' || o.limb === 'rightHand' ? man[o.limb].elbow : man[o.limb].knee;
      const start = turn(inverse(o.frame), sub(o.start, o.origin));
      const to =
        w === 1
          ? add(start, turn(inverse(o.frame), delta))
          : add(current ? scale(unit(vec(current)), length(start)) : start, turn(inverse(o.frame), scale(delta, w)));
      if (length(to) < 1e-8) return;
      const hint = direction(unit(to));
      if (o.limb === 'leftHand' || o.limb === 'rightHand') man[o.limb].elbow = hint;
      else man[o.limb].knee = hint;
    }
  };
  return editMan(original, selected, g.range, change);
}
