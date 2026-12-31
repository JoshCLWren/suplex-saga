import type { StageCamera } from './camera';
import type { PairBoundsX } from '../three/pairBounds';
import type { divePlacement } from './divePlacement';

interface NativeFocus {
  origin: number;
  floor: number;
  metre: number;
  dive?: ReturnType<typeof divePlacement>;
  target: { from: number };
  o: { attacker: { visibleHeight: number } };
  fitX?: PairBoundsX;
}

/** Keep the existing shot and widen only as needed by the accumulated projected clip bounds. */
export function focusNativeMove(camera: StageCamera, m: NativeFocus): void {
  const fitX = camera.view?.fitNativePair ? m.fitX : undefined;
  if (!m.dive) {
    camera.focus({ x: m.origin, y: m.floor - m.metre, spread: m.metre * 0.8, fitX });
    return;
  }
  const mid = camera.view.width / 2;
  const top = Math.min(m.dive.postY - m.o.attacker.visibleHeight, m.floor - m.metre * 3.6);
  camera.focus({
    x: mid,
    y: (top + m.floor) / 2,
    spread: 2 * Math.max(Math.abs(m.dive.postX - mid), Math.abs(m.target.from - mid)),
    height: m.floor - top,
    minZoom: 0.5,
    fitX,
  });
}
