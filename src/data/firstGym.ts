// Full-source fighters declare their gym status in the asset catalogue. Candidate
// models are selectable in the editor but never silently bookable in a live match.
import { isNpcModel } from './npcRoles';
import { OPEN_FIGHTER_POOL, type PoolRow } from './openPool';
import { SOURCE_QUALITY_MODELS, sourceQualityModel } from './sourceQualityModels';

/** The four IDs in version-one gym saves; required when extending an existing career. */
export const ORIGINAL_GYM_IDS = ['kojiro-sakamoto', 'tane-whakatau', 'esteban-cienfuegos', 'lazaro-echevarria'];
const fighters = SOURCE_QUALITY_MODELS.filter(
  ({ id, gymRole }) => !isNpcModel(id) && (gymRole === 'starter' || gymRole === 'bookable' || gymRole === 'candidate')
);
export const FIRST_GYM_POOL: readonly PoolRow[] = fighters.map(({ id }) => {
  const row = OPEN_FIGHTER_POOL.find(([model]) => model === id);
  if (!row) throw Error('Missing first gym fighter: ' + id);
  return row;
});
export const FIRST_GYM_STARTERS = FIRST_GYM_POOL.filter(([id]) => sourceQualityModel(id)?.gymRole === 'starter');
export const FIRST_GYM_ACTIVE = FIRST_GYM_POOL.filter(([id]) => sourceQualityModel(id)?.gymRole !== 'candidate');
export const isGymBookableModel = (id: string): boolean =>
  !isNpcModel(id) && FIRST_GYM_ACTIVE.some(([model]) => model === id);
