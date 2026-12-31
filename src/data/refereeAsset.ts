import { NPC_ROLES } from './npcRoles';

const assigned = NPC_ROLES.referee;
const atlas = assigned.atlas;
/** Existing source-quality official and generated gestures, derived from the NPC role asset. */
export const REFEREE_ASSET = {
  id: assigned.id,
  name: assigned.name,
  model: assigned.model,
  sheet: atlas.sheet,
  cell: atlas.cell,
  columns: atlas.columns,
  rows: atlas.rows,
  feet: atlas.feetY / atlas.cell,
  standingPx: atlas.standingPx,
  pixelsPerMetre: atlas.pixelsPerMetre,
};

// Frame identifiers are used by actual match gestures and pin timing.
export const REF = { STAND: 0, WALK: 1, CROUCH: 2, HAND_UP: 3, SLAP: 4, POINT: 5, WAVE: 6, RAISE: 7 } as const;
export type RefereeFrame = (typeof REF)[keyof typeof REF];
export const REFEREE_TEXTURE = atlas.texture;

/** A failed or incomplete official atlas must not become a missing-texture stand-in. */
export function refereeFramesReady(hasFrame: (name: string) => boolean): boolean {
  return Object.values(REF).every((frame) => hasFrame(String(frame)));
}
