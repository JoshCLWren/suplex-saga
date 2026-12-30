// Keep all four saved source-quality identities. Only the measured-ready three may book bouts.
// Keep the larger roster catalogue available to the editor and future world expansion.
import { OPEN_POOL, type PoolRow } from './openPool';

const ids = ['kojiro-sakamoto', 'tane-whakatau', 'esteban-cienfuegos', 'lazaro-echevarria'];
export const FIRST_GYM_POOL: readonly PoolRow[] = ids.map((id) => {
  const row = OPEN_POOL.find(([model]) => model === id);
  if (!row) throw Error('Missing first gym fighter: ' + id);
  return row;
});
export const FIRST_GYM_STARTERS = FIRST_GYM_POOL.slice(0, 2);

// Esteban's exact native model remains available to the editor and in saved career records.
// His source-quality match visuals worked, but cold readiness measured 45–62s; hold normal
// bookings until that post-decode delay is resolved. Do not silently switch to the old pack.
export const FIRST_GYM_ACTIVE = FIRST_GYM_POOL.filter(([id]) => id !== 'esteban-cienfuegos');
export const isGymBookableModel = (id: string): boolean => FIRST_GYM_ACTIVE.some(([model]) => model === id);
