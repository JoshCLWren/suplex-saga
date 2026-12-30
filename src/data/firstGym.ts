// First playable area: two full-source fighters and two curated adult reserve opponents.
// Keep the larger roster catalogue available to the editor and future world expansion.
import { OPEN_POOL, type PoolRow } from './openPool';

const ids = ['kojiro-sakamoto', 'tane-whakatau', 'esteban-cienfuegos', 'lazaro-echevarria'];
export const FIRST_GYM_POOL: readonly PoolRow[] = ids.map((id) => {
  const row = OPEN_POOL.find(([model]) => model === id);
  if (!row) throw Error('Missing first gym fighter: ' + id);
  return row;
});
export const FIRST_GYM_STARTERS = FIRST_GYM_POOL.slice(0, 2);
