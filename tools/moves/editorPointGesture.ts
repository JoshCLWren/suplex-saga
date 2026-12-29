import type { Move, Result } from '../../src/data/moveFile/move';
import type { Vec } from '../../src/data/moveFile/vec';
import { locked, selectionAt, type Selection } from './editorEdit';
import type { BlendRange } from './editorBlend';
import type { cameraAxes } from './editorView';
import { dragTargetWorld } from './editorDragTarget';
import { dragKeyAt } from './editorTimeline';

export interface PointGesture {
  original: Move;
  before: Move;
  timeBefore: number;
  selected: Selection;
  world: Vec;
  targetWorld: Vec;
  x: number;
  y: number;
  release: boolean;
  blend: BlendRange;
  axes: ReturnType<typeof cameraAxes>;
}

export function beginPointGesture(
  before: Move,
  result: Result,
  timeBefore: number,
  selected: Selection,
  world: Vec,
  event: Pick<PointerEvent, 'clientX' | 'clientY'>,
  axes: ReturnType<typeof cameraAxes>,
  scales: readonly [number, number],
  blend: BlendRange
): { gesture: PointGesture; seconds: number } {
  const added = dragKeyAt(before, result, timeBefore, scales, selected.sizes);
  const at = { ...selected, pose: added.key };
  const man = selectionAt(added.move, at).man;
  const [a, d] = scales;
  return {
    seconds: added.seconds,
    gesture: {
      original: added.move,
      before,
      timeBefore,
      selected: at,
      world,
      targetWorld: dragTargetWorld(added.move, man, at.handle, (a + d) / 2, at.who === 'attacker' ? a : d, world),
      x: event.clientX,
      y: event.clientY,
      release: locked(man, at.handle),
      blend,
      axes,
    },
  };
}
