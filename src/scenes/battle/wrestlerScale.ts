// Depth scaling for wrestlers: the closer to the top of the screen a man stands, the smaller
// he is. Measured from the normal standing line, so a man standing on it keeps his full size.

/** A man further back than the standing line is never smaller than three quarters of his in-ring height. */
export const MIN_DEPTH_SCALE = 0.75;

/**
 * The scale for a man whose feet are at yPos, measured from the normal standing line.
 * At or in front of the line he keeps full size; the further back (higher on the screen) he
 * stands, the smaller he gets, down to MIN_DEPTH_SCALE at topY, the top of the play area.
 */
export function depthScale(yPos: number, standingLineY: number, topY: number): number {
  if (yPos >= standingLineY) return 1;
  const span = standingLineY - topY;
  if (span <= 0) return MIN_DEPTH_SCALE;
  const back = (standingLineY - yPos) / span;
  return Math.max(MIN_DEPTH_SCALE, 1 - (1 - MIN_DEPTH_SCALE) * back);
}
