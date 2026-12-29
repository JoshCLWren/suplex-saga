/** The match tilts the ring this far about Y; a stationary ring uses the inverse camera turn. */
export const MATCH_STAGE_TURN = (-18 * Math.PI) / 180;
export const MATCH_VIEW_DIRECTION: readonly [number, number, number] = [
  -Math.sin(MATCH_STAGE_TURN),
  0,
  Math.cos(MATCH_STAGE_TURN),
];
