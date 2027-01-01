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

// Frames 0–7 retain stable gesture identities; actual sampled motion occupies
// 8–23. The source generator and runtime share this named catalogue.
export const REF_GAIT = {
  frames: [8, 9, 10, 11, 12, 13, 14, 15],
  sampleMs: [0, 32.5, 130, 195, 260, 292.5, 390, 455],
  // Actual Darius support ankle offsets, measured in source model metres.
  advanceMetres: [
    0.03724881126346977, 0.11489434252981123, 0.09471469228393534, 0.09427026616767621, 0.036573232295980085,
    0.11174039249225125, 0.09735734493765577, 0.09555097810899016,
  ],
  cycleMs: 520,
} as const;
export const REF_DESCENT = [16, 17] as const;
export const REF_COUNT_ARC = [18, 19, 20, 21, 22, 23] as const;
export const REF_ATLAS_FRAMES = [...Object.values(REF), ...REF_GAIT.frames, ...REF_DESCENT, ...REF_COUNT_ARC];

/** A failed or incomplete official atlas must not become a missing-texture stand-in. */
export function refereeFramesReady(hasFrame: (name: string) => boolean): boolean {
  return REF_ATLAS_FRAMES.every((frame) => hasFrame(String(frame)));
}
