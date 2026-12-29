import type { Move, Result } from '../../src/data/moveFile/move';
import { sizeOf } from '../../src/scenes/three/fromFile/parts';
import type { Men } from '../../src/scenes/three/fromFile/pose';
import { beginManipulation, type Gesture } from './editorManipulation';
import type { BodyTarget } from './editorPicking';
import type { Selection } from './editorEdit';
import type { BlendRange } from './editorBlend';
import { dragKeyAt } from './editorTimeline';
import type { cameraAxes } from './editorView';

export interface ActiveDrag {
  gesture: Gesture;
  before: Move;
  timeBefore: number;
  x: number;
  y: number;
  pointer: number;
}
export function captureGesture(
  e: Pick<PointerEvent, 'clientX' | 'clientY' | 'pointerId'>,
  doc: Move,
  result: Result,
  time: number,
  men: Men,
  s: Selection,
  target: BodyTarget,
  axes: ReturnType<typeof cameraAxes>,
  height: number,
  range: BlendRange,
  turning: boolean
): ActiveDrag {
  const a = sizeOf(men.attacker),
    d = sizeOf(men.defender);
  const added = dragKeyAt(doc, result, time, [a, d], s.sizes);
  const gesture = beginManipulation(
    added.move,
    { ...s, pose: added.key },
    target,
    men[target.who],
    axes,
    height,
    range,
    {
      spread: (a + d) / 2,
      height: target.who === 'attacker' ? a : d,
      corner: added.move.category === 'toprope' ? 1.5 : -1.5,
    },
    turning
  );
  return { gesture, before: doc, timeBefore: time, x: e.clientX, y: e.clientY, pointer: e.pointerId };
}
