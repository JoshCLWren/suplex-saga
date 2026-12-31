import { FIRST_GYM_POOL, FIRST_GYM_STARTERS, ORIGINAL_GYM_IDS } from '../../data/firstGym';
import { applyCast } from '../../data/openCast';
import { restoreWrestlerTemplate, WRESTLER_TEMPLATES } from '../../data/roster';
import type { RivalStable, SaveData, WrestlerTemplate } from '../../types';
import { createInitialChampionships, syncLegacyTitleFlags } from '../championships';
import { buildAuthoritativeWrestlerState } from '../world/wrestlers';
import { createDefaultSave } from './defaults';

/** Each new gym slot gets a separate independent opponent; existing saves retain their original state. */
function gymRival(id: string, index: number): RivalStable {
  return {
    id: 'gym_rival_' + index,
    name: WRESTLER_TEMPLATES[id].name,
    rankPoints: 950,
    wins: 0,
    losses: 0,
    memberIds: [id],
    managerId: null,
    accentColor: '#ffa94d',
    titlesHeld: [],
  };
}

// The selected starter and every curated model occupy one distinct existing template slot.
export function makeGymCareer(hero: WrestlerTemplate, stableName: string): SaveData {
  const chosen = structuredClone(hero);
  const slots = Object.keys(WRESTLER_TEMPLATES).slice(0, FIRST_GYM_POOL.length);
  if (chosen.id !== slots[0] || !FIRST_GYM_STARTERS.some(([id]) => id === chosen.appearance.model)) {
    throw Error('Choose a first-gym wrestler before starting a career');
  }
  const selected = FIRST_GYM_POOL.filter(([id]) => id !== chosen.appearance.model);
  const data = createDefaultSave(hero.id, stableName);
  const cast = [chosen.appearance.model, ...selected.map(([id]) => id)];
  applyCast(cast);
  restoreWrestlerTemplate(chosen);
  const rivals = slots.slice(1).map((id, index) => gymRival(id, index + 1));
  data.gym = true;
  data.draftCompleted = true;
  data.cast = cast;
  data.hero = chosen;
  data.currentRoom = 'dojo';
  data.rosterIds = [chosen.id];
  data.maxRosterSize = 1;
  data.rivalStables = rivals;
  data.dojoScoutIds = [];
  data.jailedWrestlerIds = [];
  data.wrestlers = {
    [chosen.id]: buildAuthoritativeWrestlerState(chosen.id, { stableId: 'player', isCaptain: true }),
  };
  for (const rival of rivals) {
    const id = rival.memberIds[0];
    data.wrestlers[id] = buildAuthoritativeWrestlerState(id, { stableId: rival.id });
  }
  data.championships = createInitialChampionships([], [chosen.id]);
  data.recentNews = ['Welcome to the gym. Choose an available opponent to book a singles match.'];
  syncLegacyTitleFlags(data);
  return data;
}

/** Restore only this new gym save, not the old unfinished world. */
export function restoreGymCareer(data: SaveData): boolean {
  const ids = new Set(FIRST_GYM_POOL.map(([id]) => id));
  if (
    !data.gym ||
    !data.draftCompleted ||
    !data.hero ||
    !Array.isArray(data.cast) ||
    !Array.isArray(data.rivalStables) ||
    !data.wrestlers ||
    data.cast.length > ids.size ||
    new Set(data.cast).size !== data.cast.length ||
    !ORIGINAL_GYM_IDS.every((id) => data.cast.includes(id)) ||
    !data.cast.every((id) => ids.has(id)) ||
    data.cast[0] !== data.hero.appearance.model ||
    !FIRST_GYM_STARTERS.some(([id]) => id === data.hero?.appearance.model)
  )
    return false;
  // Append only known new models, preserving the slot order, wins, injuries,
  // relationships, and every pre-existing fighter/stable in this saved career.
  const missing = FIRST_GYM_POOL.filter(([id]) => !data.cast.includes(id)).map(([id]) => id);
  const targets = Object.keys(WRESTLER_TEMPLATES).slice(data.cast.length, data.cast.length + missing.length);
  if (
    targets.length !== missing.length ||
    targets.some(
      (id, index) =>
        Boolean(data.wrestlers[id]) ||
        data.rivalStables.some(
          (stable) => stable.id === 'gym_rival_' + (data.cast.length + index) || stable.memberIds.includes(id)
        )
    )
  )
    return false;
  const cast = [...data.cast, ...missing];
  applyCast(cast);
  restoreWrestlerTemplate(data.hero);
  for (const [index, id] of targets.entries()) {
    const rival = gymRival(id, data.cast.length + index);
    data.rivalStables.push(rival);
    data.wrestlers[id] = buildAuthoritativeWrestlerState(id, { stableId: rival.id });
  }
  data.cast = cast;
  return true;
}
