// Old manager art is only needed if the dormant map or an actual ringside role is in use.
// Keep the same role/frame contract until those actors have their own source-quality models.
import type { MatchDef, SaveData } from '../types';

export const MANAGER_CELL = 384;
const COLUMNS: Record<string, number> = { eddie_vane: 0, coach_kowal: 1, viper_vance: 2, glamour_gus: 3 };
const PER_MAN = 12;
export const managerFrame = (id: string, step: number): number => (COLUMNS[id] ?? 0) * PER_MAN + step;
export const hasManagerArt = (id: string | null | undefined): id is string => !!id && Object.hasOwn(COLUMNS, id);

type Sheet = 'manager_moves' | 'manager_moves_alt';
interface ManagerArtLoader {
  textures: { exists(key: string): boolean };
  load: { spritesheet(key: string, url: string, config: { frameWidth: number; frameHeight: number }): unknown };
}

/** Area fights never have a corner; a gym match with no active hires has no manager art. */
export function ringsideCast(
  data: Pick<SaveData, 'activeManagerId' | 'rivalStables'>,
  match: Pick<MatchDef, 'areaMatchType' | 'rivalStableId'>
): { player: string | null; rival: string | null } {
  if (match.areaMatchType) return { player: null, rival: null };
  const player = data.activeManagerId;
  const rival = data.rivalStables.find((r) => r.id === match.rivalStableId)?.managerId;
  return { player: hasManagerArt(player) ? player : null, rival: hasManagerArt(rival) ? rival : null };
}

function loadManagerSheet(scene: ManagerArtLoader, key: Sheet): void {
  if (!scene.textures.exists(key))
    scene.load.spritesheet(key, `assets/sprites/doll/${key}.webp`, {
      frameWidth: MANAGER_CELL,
      frameHeight: MANAGER_CELL,
    });
}

/** The old map allows hiring while already walking around. Its scene needs the normal sheet. */
export function preloadMapManagerArt(scene: ManagerArtLoader): void {
  loadManagerSheet(scene, 'manager_moves');
}

export function preloadRingsideManagerArt(scene: ManagerArtLoader, cast: ReturnType<typeof ringsideCast>): void {
  if (!cast.player && !cast.rival) return;
  loadManagerSheet(scene, 'manager_moves');
  if (cast.player && cast.rival === cast.player) loadManagerSheet(scene, 'manager_moves_alt');
}
