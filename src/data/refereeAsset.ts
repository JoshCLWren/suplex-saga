import { REFEREE_ATLAS_PX_PER_METRE } from '../scenes/three/modelScale';

/** Darius Mistry is the selected in-ring official, not a selectable fighter. */
export const REFEREE_ASSET = {
  id: 'darius-mistry',
  name: 'Darius Mistry',
  model: 'assets/3d/source-quality/darius-mistry.8996d1cb.glb',
  sheet: 'assets/3d/source-quality/darius-mistry.8996d1cb.referee-c0b470c8.png',
  cell: 384,
  columns: 4,
  rows: 2,
  feet: 362 / 384,
  standingPx: 288,
  pixelsPerMetre: REFEREE_ATLAS_PX_PER_METRE,
} as const;

// Frame identifiers are used by actual match gestures and pin timing.
export const REF = { STAND: 0, WALK: 1, CROUCH: 2, HAND_UP: 3, SLAP: 4, POINT: 5, WAVE: 6, RAISE: 7 } as const;
export type RefereeFrame = (typeof REF)[keyof typeof REF];
export const REFEREE_TEXTURE = 'referee_darius_c0b470c8';

/** A failed or incomplete official atlas must not become a missing-texture stand-in. */
export function refereeFramesReady(hasFrame: (name: string) => boolean): boolean {
  return Object.values(REF).every((frame) => hasFrame(String(frame)));
}
