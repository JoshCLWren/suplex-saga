import type { Move } from '../../src/data/moveFile/move';
import type { Role } from '../../src/data/moveFile/sample';
import { describeTarget } from './editorSticky';
import { dragMarker } from './editorDragTarget';
import { locked, selectionAt, type Selection } from './editorEdit';
import { pointHandle, uniqueTargets, type BodyHandle, type BodyTarget, type PickTarget } from './editorPicking';
import { project, type cameraAxes } from './editorView';
import { boundedMarkers } from './editorViewport';

type Axes = ReturnType<typeof cameraAxes>;
export function drawBodyMarkers(
  handles: HTMLElement,
  picks: readonly PickTarget[],
  axes: Axes,
  w: number,
  h: number,
  selectedBody: BodyTarget | undefined,
  select: (who: Role, part: BodyHandle) => { doc: Move; s: Selection } | undefined,
  begin: (e: PointerEvent, target: BodyTarget, axes: Axes, height: number) => void,
  selected: (target: BodyTarget) => void
): void {
  const targets = uniqueTargets(picks);
  const positions = boundedMarkers(
    targets.map((t) => project(t.world, axes, w, h)),
    w,
    h
  );
  for (const [index, target] of targets.entries()) {
    const { who, part } = target,
      selection = select(who, part);
    if (!selection) continue;
    const { doc, s } = selection;
    const [x, y] = positions[index],
      [bodyX, bodyY] = project(target.world, axes, w, h);
    const marker = dragMarker(who, part, x, y, pointHandle(part) && locked(selectionAt(doc, s).man, part));
    if (pointHandle(part) && part !== 'hips') {
      const anchor = selectionAt(doc, s).man[part].target;
      if (anchor.kind === 'body' || anchor.kind === 'ring') {
        marker.title += ' · ' + describeTarget(anchor);
        marker.setAttribute('aria-description', describeTarget(anchor));
      }
    }
    marker.dataset.bodyX = String(bodyX);
    marker.dataset.bodyY = String(bodyY);
    if (selectedBody?.who === who && selectedBody.part === part) marker.classList.add('selected');
    marker.addEventListener('pointerdown', (e) => begin(e, target, axes, h));
    marker.onclick = () => selected(target);
    handles.append(marker);
  }
}
