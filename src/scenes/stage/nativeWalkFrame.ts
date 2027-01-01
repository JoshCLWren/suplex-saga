import { walkFrame } from '../../systems/paperDoll';

// Measured with the existing Poser on Kojiro and Tane: forefoot X relative
// to pelvis changes 0.317–0.326 m between the two opposite lead-foot
// frames. Two atlas cells span that travel. This is a screen-projected
// gait estimate, not an IK plant or imported motion.
const METRES_PER_CELL = 0.16;

/** Select the same four support-sheet cells by projected travel rather than
 * elapsed time. The physical stage scale cancels viewport/zoom changes. */
export function distanceWalkFrame(travelPx: number, pixelsPerMetre: number): number {
  if (!Number.isFinite(travelPx) || !Number.isFinite(pixelsPerMetre) || pixelsPerMetre <= 0) return walkFrame(0);
  return walkFrame(Math.abs(travelPx) / pixelsPerMetre / METRES_PER_CELL);
}
