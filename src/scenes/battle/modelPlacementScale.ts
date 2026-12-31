import type { Floor, PlacementBout } from './placement';
import { usesApron } from './boutRules';
import { ordinaryRingSingles, portraitRingSingles, wrestlerWidthDivisor } from './phoneComposition';
import { OPAQUE_WRESTLER_PX, RINGSIDE_BOUNDS } from './ringGeometry';
import { MODEL_REFERENCE_METRES, STAGE_REFERENCE_PX, sharedStageModelScale } from '../three/modelScale';
import { projectedRingMetre } from '../three/ring3d';

/** The two teams are in one world. Choose one reference height and headroom
 * from the whole stage, not separate per-template visual body multipliers. */
export function modelPlacementScale(bout: PlacementBout, floor: Floor): number {
  if (bout.match.bgKey === 'arena_indie' && ordinaryRingSingles(bout, floor.floorView)) {
    // Same foot line as the neutral singles placement. Ring perspective is baked into static
    // art, so calibrate the shared orthographic actor plane to its physical metre at this depth.
    const neutralFloor = floor.matTopY + (floor.matBottomY - floor.matTopY) * 0.64;
    const metre = projectedRingMetre((neutralFloor - floor.bgTop) / floor.bgH, floor.bgW);
    return (metre * MODEL_REFERENCE_METRES) / STAGE_REFERENCE_PX;
  }
  const active = (team: PlacementBout['players']) => team.filter((u) => u.activeSlot >= 0 && !u.ko);
  const players = active(bout.players);
  const rivals = active(bout.rivals);
  const count = usesApron(bout) ? 1 : Math.max(1, players.length, rivals.length);
  const portrait = portraitRingSingles(bout, floor.w, floor.h, floor.floorView);
  const widthBudget = ((floor.matRightX - floor.matLeftX) / wrestlerWidthDivisor(count, portrait)) * OPAQUE_WRESTLER_PX;
  const heightBudget = bout.match.areaMatchType ? floor.visibleH * 0.62 : floor.bgH * floor.bounds.man;
  const men = [...players, ...rivals];
  const footLevels = [floor.matTopY];
  if (floor.floorView && men.some((u) => !bout.outside.has(u.uid))) {
    footLevels.push(floor.bgTop + floor.bgH * RINGSIDE_BOUNDS.mat);
  }
  if (men.some((u) => u.onApron)) {
    footLevels.push(...floor.bounds.apron.map(([, y]) => floor.bgTop + floor.bgH * y));
  }
  return sharedStageModelScale(widthBudget, heightBudget, Math.max(60, Math.min(...footLevels) - floor.topHudSafeY));
}
