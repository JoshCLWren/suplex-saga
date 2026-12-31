import { NPC_ROLES } from '../../data/npcRoles';

/** Shared calibration for 3D support sheets, authored pair rendering, and the ring official.
 * The 118px unit is a reference length, not the actual height of a wrestler. The
 * loaded mesh already contains the athlete's own metre-space dimensions. */
export const MODEL_REFERENCE_METRES = 1.85;
export const STAGE_REFERENCE_PX = 118;
export const SUPPORT_REFERENCE_PX = 184;
export const SUPPORT_GROUND_PX = 220;
export const NATIVE_ATLAS_PX_PER_METRE = 128;
export const REFEREE_ATLAS_PX_PER_METRE = NPC_ROLES.referee.atlas.pixelsPerMetre;

export const supportAtlasMetre = SUPPORT_REFERENCE_PX / MODEL_REFERENCE_METRES;
export const referencePixelsToMetre = (pixels: number): number => pixels / MODEL_REFERENCE_METRES;
export const stagePixelsPerMetre = (unitScale: number): number =>
  referencePixelsToMetre(unitScale * STAGE_REFERENCE_PX);

/** Phaser scales a support cell, even if rendered at half resolution on a phone. */
export const supportSpriteUnit = (sheetScale: number): number => STAGE_REFERENCE_PX / SUPPORT_REFERENCE_PX / sheetScale;

export function sharedStageModelScale(widthBudget: number, heightBudget: number, headroom: number): number {
  // Fit the entire visible-height domain of the support projection (up to its
  // top edge), not just the reference man. A taller actual mesh keeps its height.
  const fullSupportBudget = (headroom * SUPPORT_REFERENCE_PX) / SUPPORT_GROUND_PX;
  const referenceHeight = Math.min(widthBudget, heightBudget, fullSupportBudget);
  return Math.min(2.8, Math.max(0.4, referenceHeight / STAGE_REFERENCE_PX));
}
