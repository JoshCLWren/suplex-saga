import type { PairSizes } from './editorPairGeometry';
import type { Move, Result } from '../../src/data/moveFile/move';
import { sub } from '../../src/data/moveFile/vec';
import type { Men } from '../../src/scenes/three/fromFile/pose';
import { partAt } from '../../src/scenes/three/fromFile/parts';
import { project, type cameraAxes } from './editorView';
import { rotateSteps, viewAxis, type Rotation, type ViewAxis } from './editorRotate';
import { dragKeyAt } from './editorTimeline';

interface Frame {
  doc: Move;
  result: Result;
  time: number;
  scales: readonly [number, number];
  sizes: PairSizes;
}
interface GripActions {
  current(): Frame | undefined;
  stop(): void;
  preview(next: Move, time: number): void;
  commit(original: Move, next: Move, key: string): void;
  report(text: string): void;
}

/** A ↻ button beside a man. Its transaction begins with an unsaved insertion, if needed. */
function rotateGrip(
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
    if (!down.isPrimary || down.button !== 0) return;
    down.preventDefault();
    down.stopPropagation();
    const captured = a.current();
    if (!captured) return;
    const before = captured;
    a.stop();
    const pointer = down.pointerId;
    const box = layer.getBoundingClientRect();
    // Screen y runs downwards, so it is flipped to make a counterclockwise drag positive.
    const angle = (e: PointerEvent) => Math.atan2(box.top + hips[1] - e.clientY, e.clientX - box.left - hips[0]);
    const start = angle(down);
    const later = document.getElementById('turn-later');
    let added: ReturnType<typeof dragKeyAt>;
    try {
      added = dragKeyAt(before.doc, before.result, before.time, before.scales, before.sizes);
    } catch (e) {
      a.report(String(e));
      return;
    }
    let next = added.move,
      visible = before.doc;
    const active = () => a.current()?.doc === visible;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointer || !active()) return;
      const swept = ((((angle(e) - start) * 180) / Math.PI + 540) % 360) - 180;
      const degrees = Math.round(swept / 5) * 5;
      const all = later instanceof HTMLInputElement && later.checked;
      next = rotateSteps(added.move, {
        outcome: before.result.id,
        key: added.key,
        who,
        axis: view.axis,
        turn: degrees * view.toward,
        later: all,
        scales: before.scales,
        sizes: before.sizes,
      });
      visible = next;
      a.preview(next, added.seconds);
      a.report('Rotating ' + who + ' ' + degrees + '°' + (all ? ', this step and every later one' : ''));
    };
    function done(commit: boolean) {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', escape);
      window.removeEventListener('blur', blur);
      if (!active()) return;
      if (commit && next !== added.move) a.commit(before.doc, next, added.key);
      else a.preview(before.doc, before.time);
    }
    const up = (e: PointerEvent) => {
      if (e.pointerId === pointer) done(true);
    };
    const cancel = (e: PointerEvent) => {
      if (e.pointerId === pointer) done(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') done(false);
    };
    const blur = () => done(false);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', escape);
    window.addEventListener('blur', blur);
  };
  return grip;
}

export function rotationGrips(
  layer: HTMLElement,
  men: Men,
  axes: ReturnType<typeof cameraAxes>,
  w: number,
  h: number,
  a: GripActions
) {
  const view = viewAxis(sub(axes.position, axes.center));
  for (const who of ['attacker', 'defender'] as const) {
    const hips = project(partAt(men[who], 'hips', [0, 0, 0]), axes, w, h);
    layer.append(rotateGrip(who, [hips[0], hips[1]], view, layer, a));
  }
}
