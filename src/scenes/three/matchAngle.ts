/** The match tilts the ring this far about Y; a stationary ring uses the inverse camera turn. */
import { GYM } from '../../data/arenaFile/gym';

export const MATCH_STAGE_TURN = (GYM.camera.matchTurnDegrees * Math.PI) / 180;
export const MATCH_VIEW_DIRECTION: readonly [number, number, number] = [
  -Math.sin(MATCH_STAGE_TURN),
  0,
  Math.cos(MATCH_STAGE_TURN),
];
