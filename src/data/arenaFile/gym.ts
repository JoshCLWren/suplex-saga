import data from '../../../arenas/gym.json';
import { readArena } from './check';

const read = readArena(data);
if (!read.ok) throw new Error('Invalid gym arena:\n' + read.problems.join('\n'));
/** Canonical current gym. Consumers derive geometry/guide values; no parallel authored tables. */
export const GYM = read.arena;
