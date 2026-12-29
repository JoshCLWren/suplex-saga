import type { Role, Size } from '../../src/data/moveFile/sample';
import { REFERENCE } from '../../src/scenes/three/fromFile/parts';
import { cornerX } from '../../src/scenes/three/fromFile/pose';

export type PairScales = readonly [number, number];
export type PairSizes = readonly [Size, Size];

/** Editor estimates for unloaded classes, chosen inside the runtime's existing height bands.
 * They are representative heights, not measurements of any wrestler. The reference rig is 1.80 m. */
const CLASS_HEIGHT: Record<Size, number> = { small: 1.6, medium: REFERENCE, huge: 2.1 };

export function referenceScale(size: Size): number {
  return CLASS_HEIGHT[size] / REFERENCE;
}

export function sizeForScale(scale: number): Size {
  const height = scale * REFERENCE;
  return height < 1.7 ? 'small' : height > 2 ? 'huge' : 'medium';
}

export function pairScales(actual: PairScales, current: PairSizes, wanted: PairSizes): PairScales {
  return [
    wanted[0] === current[0] ? actual[0] : referenceScale(wanted[0]),
    wanted[1] === current[1] ? actual[1] : referenceScale(wanted[1]),
  ];
}

export function pairGeometry(category: string, who: Role, actual: PairScales, current: PairSizes, wanted: PairSizes) {
  const [a, d] = pairScales(actual, current, wanted);
  return { corner: cornerX(category), spread: (a + d) / 2, height: who === 'attacker' ? a : d };
}
