// Depth-based wrestler scaling: the closer to the top of the screen, the smaller the wrestler.
// This prevents size jumps when men leave/enter the ring, while respecting the owner's depth rule.

/**
 * Calculates the scale factor for a wrestler based on his vertical position.
 *
 * The closer to the top of the screen (lower yPos), the smaller the wrestler should be,
 * simulating depth perspective. However, a wrestler should never be crushed below a
 * minimum scale (approximately 3/4 of normal size).
 *
 * @param yPos - The wrestler's y position on screen
 * @param screenTop - The top of the visible screen area (typically topHudSafeY)
 * @param screenBottom - The bottom of the visible screen area
 * @param minScale - Minimum scale factor (default 0.75 = 3/4 of normal size)
 * @returns The scale factor to apply to the wrestler's size
 */
export function depthBasedScale(
  yPos: number,
  screenTop: number,
  screenBottom: number,
  minScale: number = 0.75
): number {
  // If the wrestler is at or below the bottom, he's at full scale
  if (yPos >= screenBottom) return 1.0;

  // If the wrestler is at or above the top, he's at minimum scale
  if (yPos <= screenTop) return minScale;

  // Calculate how far up the screen the wrestler is (0 = at bottom, 1 = at top)
  const screenHeight = screenBottom - screenTop;
  const distanceFromBottom = yPos - screenTop;
  const normalizedY = distanceFromBottom / screenHeight;

  // Scale linearly from 1.0 at bottom to minScale at top
  // This gives a gentle depth effect without crushing wrestlers
  const scale = normalizedY + (1 - normalizedY) * minScale;

  // Clamp to valid range
  return Math.min(1.0, Math.max(minScale, scale));
}

/**
 * Calculates the scale factor specifically for a wrestler left in the ring when
 * the camera is in floor view (showing the ringside perspective).
 *
 * @param yPos - The wrestler's y position
 * @param screenTop - The top safe area (topHudSafeY)
 * @param screenBottom - The bottom of the screen
 * @returns The scale factor
 */
export function ringDepthScale(yPos: number, screenTop: number, screenBottom: number): number {
  // For ring depth, we use a slightly higher minimum (0.75) to ensure wrestlers
  // in the ring are always visible and not too small
  return depthBasedScale(yPos, screenTop, screenBottom, 0.75);
}
