import { WRESTLER_TEMPLATES } from '../../data/roster';
import { GYM_COACH_MODEL, GYM_COACH_ID } from '../../data/gymProfiles';
import { isGymBookableModel } from '../../data/firstGym';
import type { MatchDef } from '../../types';
import type { GameStateManager } from '../../systems/gameState';
import { loadMen } from '../three/models';
import { retireGymSheets } from '../../systems/wrestlerSheets';
import type Phaser from 'phaser';

// Share exactly the same model identity resolution with the eventual battle units.
export const playerMatchTemplate = (id: string) => WRESTLER_TEMPLATES[id] ?? WRESTLER_TEMPLATES.rocco;
export const rivalMatchAppearance = (rival: MatchDef['rivals'][number]) =>
  rival.appearance ?? WRESTLER_TEMPLATES[rival.id]?.appearance ?? WRESTLER_TEMPLATES.rocco.appearance;

type BookingState = Pick<GameStateManager, 'data' | 'getActiveRoster'>;

export function bookedGymModelIds(state: BookingState, match: MatchDef): string[] {
  if (
    !state.data.gym ||
    match.format !== '1v1' ||
    match.areaMatchType ||
    match.isGauntlet ||
    (match.playerSlots ?? match.activeSlots) !== 1 ||
    (match.rivalSlots ?? match.activeSlots) !== 1 ||
    match.rivals.length !== 1
  )
    return [];
  const lead = state.getActiveRoster()[0];
  const rival = match.rivals[0];
  if (!lead || !rival) return [];
  const a = playerMatchTemplate(lead.id).appearance.model;
  const b = rivalMatchAppearance(rival).model;
  const eligibleOpponent = match.practice
    ? b === GYM_COACH_MODEL && rival.id === GYM_COACH_ID
    : isGymBookableModel(b ?? '');
  return a && b && a !== b && isGymBookableModel(a) && eligibleOpponent ? [a, b] : [];
}

/** Start only the already-booked current pair (ordinary or dedicated coach practice) alongside arena preload. This is not a
 * readiness decision: modelSheet still awaits the same cached promise and owns failure/retry. */
export async function warmBookedGymModels(
  state: BookingState,
  match: MatchDef,
  scene?: Pick<Phaser.Scene, 'textures'>
): Promise<void> {
  const ids = bookedGymModelIds(state, match);
  if (!ids.length) return;
  if (scene) retireGymSheets(scene, ids);
  try {
    const models = await loadMen();
    models.selectGymPair(ids);
    await Promise.allSettled(ids.map((id) => models.model(id)));
  } catch {
    // Shared loader clears rejected entries; normal fighter preparation retains its retry/error path.
  }
}
