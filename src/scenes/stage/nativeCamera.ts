import { nativeImpactZoom } from './impactZoom';
import type { Running } from './nativeRun';
import type { StageCamera } from './camera';
import type { PairBoundsX, PairEnvelope } from '../three/pairBounds';
import type { divePlacement } from './divePlacement';

interface NativeFocus extends Partial<Pick<Running, 'clip' | 'impact' | 'landed' | 'scene'>> {
  origin: number;
  floor: number;
  metre: number;
  dive?: ReturnType<typeof divePlacement>;
  target: { from: number };
  o: { attacker: { visibleHeight: number } } & Partial<
    Pick<Running['o'], 'outcome' | 'impactDamage' | 'reduceImpactMotion' | 'keep'>
  >;
  fitX?: PairBoundsX;
  envelope?: PairEnvelope;
}

function nativeVerticalFit(camera: StageCamera, m: NativeFocus): PairBoundsX | undefined {
  const extent = camera.view?.fitNativeVertical && !m.dive ? m.envelope?.y : undefined;
  return extent && [m.floor - extent[1] * m.metre, m.floor - extent[0] * m.metre];
}

/** Prepare the same whole-clip vertical safety while actors walk to their entry pose. */
export function focusNativeApproach(camera: StageCamera, m: NativeFocus, fitX?: PairBoundsX): void {
  camera.focus({
    x: m.origin,
    y: m.floor - m.metre,
    spread: m.metre * 0.8,
    fitX,
    fitY: nativeVerticalFit(camera, m),
  });
}

/** Keep the existing shot and widen only as needed by the accumulated projected clip bounds. */
export function focusNativeMove(camera: StageCamera, m: NativeFocus): void {
  const fitX = camera.view?.fitNativePair ? m.fitX : undefined;
  if (!m.dive) {
    const fitY = nativeVerticalFit(camera, m);
    camera.focus({
      x: m.origin,
      y: m.floor - m.metre,
      spread: m.metre * 0.8,
      fitX,
      fitY,
      impactZoom: nativeImpactZoom(m),
    });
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
