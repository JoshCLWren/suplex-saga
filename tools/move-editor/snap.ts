/**
 * The height (BodyKey.y) that puts a man's lowest point on the mat. Points are his pose's pixels in body
 * heights from the middle he turns about, with y downwards as on screen. `flip` is -1 when mirrored.
 */
export function floorHeight(points: ReadonlyArray<readonly [number, number]>, degrees: number, flip: 1 | -1): number {
  const rad = (degrees * Math.PI) / 180;
  const lowest = points.reduce((low, [x, y]) => Math.max(low, x * flip * Math.sin(rad) + y * Math.cos(rad)), -Infinity);
  return lowest - 0.5;
}
