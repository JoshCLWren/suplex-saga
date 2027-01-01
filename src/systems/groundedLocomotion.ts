// Shared body-height walking pace and frame tick. Keep these independent of
// which actor's source-quality pose atlas depicts the grounded travel.
const WALK_PACE = 2.4;
export const WALK_STEP_MS = 130;
export function walkDuration(distance: number, height: number, maximum = 2000): number {
  return Math.min(maximum, (distance / height / WALK_PACE) * 1000);
}
