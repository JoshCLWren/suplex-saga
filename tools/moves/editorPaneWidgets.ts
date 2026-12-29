import type { Men } from '../../src/scenes/three/fromFile/pose';
import { bodyTargets, type BodyTarget } from './editorPicking';
import { drawBodyMarkers } from './editorBodyMarkers';
import { rotationGrips } from './editorRotateGrip';
import type { ViewFrame } from './editorViewport';

export function paneWidgets(
  frames: readonly ViewFrame[],
  men: Men,
  playing: boolean,
  selected: BodyTarget | undefined,
  select: Parameters<typeof drawBodyMarkers>[6],
  begin: (e: PointerEvent, target: BodyTarget, frame: ViewFrame) => void,
  choose: (target: BodyTarget) => void,
  rotate: Parameters<typeof rotationGrips>[5]
) {
  const picks = playing ? [] : bodyTargets(men);
  for (const frame of frames) {
    frame.pane.handles.replaceChildren();
    if (playing) continue;
    const { pane, axes, width, height } = frame;
    drawBodyMarkers(pane.handles, picks, axes, width, height, selected, select, (e, t) => begin(e, t, frame), choose);
    rotationGrips(pane.handles, men, axes, width, height, rotate);
  }
}

export function bindViewportButtons(
  choose: ReturnType<typeof import('./editorViewport').editorViewport>['choose'],
  draw: () => void
) {
  for (const v of ['front', 'side', 'top', 'behind', 'orbit', 'match'] as const) {
    const button = document.getElementById(v);
    if (button instanceof HTMLButtonElement)
      button.onclick = () => {
        choose(v);
        draw();
      };
  }
}
