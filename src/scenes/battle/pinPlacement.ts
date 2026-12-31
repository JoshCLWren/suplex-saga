/** Place the existing model-derived cover and official on the downed wrestler's mat line.
 * The cover cache already has a raised chest and bent leg, so lifting its sprite again floats it.
 * Leave counting space on the open side of the ring, within reach instead of beyond the ropes. */
export function pinPlacement(
  at: { x: number; y: number },
  dir: 1 | -1,
  attackerHeight: number,
  targetHeight: number,
  ring: { left: number; right: number }
) {
  const refSide = at.x > (ring.left + ring.right) / 2 ? -1 : 1;
  const room = refSide > 0 ? ring.right - at.x : at.x - ring.left;
  const reach = Math.max(0, Math.min(targetHeight * 0.72, room - targetHeight * 0.18));
  return {
    coverX: at.x - dir * Math.min(attackerHeight, targetHeight) * 0.14,
    coverY: at.y,
    refX: at.x + refSide * reach,
    refY: at.y - targetHeight * 0.06,
    refSide,
  };
}
