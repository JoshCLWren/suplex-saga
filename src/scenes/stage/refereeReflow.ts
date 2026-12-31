import type Phaser from 'phaser';
import type { RingGeometry } from './types';

const homeX = (ring: RingGeometry) => (ring.left + ring.right) / 2;
const homeY = (ring: RingGeometry) => ring.top + (ring.bottom - ring.top) * 0.06;

/** Keep the official's physical offset from his ring home as the viewport changes. */
export function refereeReflow(from: RingGeometry, to: RingGeometry, fromUnit: number, toUnit: number) {
  const ratio = toUnit / fromUnit;
  return {
    x: (x: number) => homeX(to) + (x - homeX(from)) * ratio,
    y: (y: number) => homeY(to) + (y - homeY(from)) * ratio,
  };
}

type CoordinateTween = Pick<Phaser.Tweens.TweenData, 'start' | 'previous' | 'current' | 'end' | 'getEndValue'>;

/** Rebase the coordinate values of an in-flight official tween, not its clock,
 * progress, completion callback or referee frame. End callback also covers a
 * tween whose pending start has not yet loaded its numeric destination. */
export function reflowCoordinateTween(tween: CoordinateTween, map: (value: number) => number): void {
  tween.start = map(tween.start);
  tween.previous = map(tween.previous);
  tween.current = map(tween.current);
  tween.end = map(tween.end);
  const getEndValue = tween.getEndValue;
  tween.getEndValue = (...args) => map(getEndValue(...args));
}
