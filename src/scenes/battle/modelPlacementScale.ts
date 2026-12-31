import type { Floor, PlacementBout } from './placement';
import { usesApron } from './boutRules';
import { portraitRingSingles, wrestlerWidthDivisor } from './phoneComposition';
import { OPAQUE_WRESTLER_PX, RINGSIDE_BOUNDS } from './ringGeometry';
import { sharedStageModelScale } from '../three/modelScale';

/** The two teams are in one world. Choose one reference height and headroom
 * from the whole stage, not separate per-template visual body multipliers. */
export function modelPlacementScale(bout: PlacementBout, floor: Floor): number {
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
