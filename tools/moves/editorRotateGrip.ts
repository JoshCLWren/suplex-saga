import type { Move } from '../../src/data/moveFile/move';
import { rotateSteps, type Rotation, type ViewAxis } from './editorRotate';

export interface GripActions {
  /** Makes sure there is a step at this moment and hands back the document and step to turn. */
  begin(): { doc: Move; outcome: string; key: string };
  preview(next: Move): void;
  commit(original: Move, next: Move): void;
  report(text: string): void;
}

/** A ↻ button beside a man. Drag it in a circle round his hips to turn him. */
export function rotateGrip(
  who: Rotation['who'],
  hips: [number, number],
  view: ViewAxis,
  layer: HTMLElement,
  a: GripActions
): HTMLButtonElement {
  const grip = document.createElement('button');
  grip.textContent = '↻';
  grip.type = 'button';
  grip.className = 'spin ' + who;
  grip.title = 'Rotate ' + who;
  grip.setAttribute('aria-label', grip.title);
  grip.style.left = hips[0] + (who === 'attacker' ? -80 : 80) + 'px';
  grip.style.top = hips[1] + 'px';
  grip.onpointerdown = (down) => {
    down.preventDefault();
    down.stopPropagation();
    const box = layer.getBoundingClientRect();
    // Screen y runs downwards, so it is flipped to make a counterclockwise drag positive.
    const angle = (e: PointerEvent) => Math.atan2(box.top + hips[1] - e.clientY, e.clientX - box.left - hips[0]);
    const start = angle(down);
    const { doc, outcome, key } = a.begin();
    const later = document.getElementById('turn-later');
    let next = doc;
    const move = (e: PointerEvent) => {
      const swept = ((((angle(e) - start) * 180) / Math.PI + 540) % 360) - 180;
      const degrees = Math.round(swept / 5) * 5;
      const all = later instanceof HTMLInputElement && later.checked;
      next = rotateSteps(doc, { outcome, key, who, axis: view.axis, turn: degrees * view.toward, later: all });
      a.preview(next);
      a.report('Rotating ' + who + ' ' + degrees + '°' + (all ? ', this step and every later one' : ''));
    };
    const done = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', done);
      window.removeEventListener('pointercancel', done);
      a.commit(doc, next);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', done);
    window.addEventListener('pointercancel', done);
  };
  return grip;
}
