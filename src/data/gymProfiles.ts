import { FIRST_GYM_POOL, isGymBookableModel } from './firstGym';
import { restoreWrestlerTemplate, WRESTLER_TEMPLATES } from './roster';
import type { WrestlerTemplate } from '../types';

// Original gym catalogue order is the existing archetype/stat assignment. Capture each definition
// before a career mutates the legacy slot table. A character keeps this profile whichever slot he occupies.
const slots = Object.values(WRESTLER_TEMPLATES)
  .slice(0, FIRST_GYM_POOL.length)
  .map((t) => structuredClone(t));
const profiles = new Map<string, WrestlerTemplate>(
  FIRST_GYM_POOL.map(([model, name], i) => {
    const template = slots[i];
    if (!template) throw Error('Missing gym profile: ' + model);
    return [model, { ...template, name, appearance: { ...template.appearance, model } }];
  })
);

function forSlot(model: string, slot: WrestlerTemplate): WrestlerTemplate {
  const template = profiles.get(model);
  if (!template) throw Error('Unknown gym fighter: ' + model);
  return { ...structuredClone(template), id: slot.id, draftNumber: slot.draftNumber, spriteKey: slot.spriteKey };
}

/** Return a fresh career hero in the established player slot, not a rerolled template. */
export function gymCareerProfile(model: string): WrestlerTemplate {
  if (!isGymBookableModel(model)) throw Error('Choose an active gym fighter');
  return forSlot(model, slots[0]);
}

/** Reassign canonical profiles by model rather than swapping their archetypes with legacy slot order. */
export function applyGymProfiles(cast: readonly string[]): void {
  cast.forEach((model, index) => {
    const slot = slots[index];
    if (!slot) throw Error('Too many gym fighters');
    restoreWrestlerTemplate(forSlot(model, slot));
  });
}

// Fixed non-bookable source candidate as the gym's coach. This does not
// promote him into career selection/standings or reuse the player's slot.
export const GYM_COACH_MODEL = 'esteban-cienfuegos';
export const GYM_COACH_ID = 'gym_coach_esteban';
export function gymCoachProfile(): WrestlerTemplate {
  const profile = profiles.get(GYM_COACH_MODEL);
  if (!profile) throw Error('Missing existing gym coach model');
  return { ...structuredClone(profile), id: GYM_COACH_ID, spriteKey: GYM_COACH_ID };
}

// Saved older creation screens could change a model's name/type. Normalize
// those identity fields only; do not replace progression, gear or appearance.
export function canonicalGymIdentity(hero: WrestlerTemplate): WrestlerTemplate {
  const profile = gymCareerProfile(hero.appearance.model ?? '');
  return { ...hero, name: profile.name, archetype: profile.archetype, styles: [...profile.styles] };
}
