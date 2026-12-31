import data from '../../npcs/roles.json';
import { readNpcRoles } from './npcRoleSpec';

const result = readNpcRoles(data);
if (!result.ok) throw Error('Invalid NPC roles:\n' + result.problems.join('\n'));

export const NPC_ROLES = result.roles;
const nonFighterIds = new Set([NPC_ROLES.referee.id, ...NPC_ROLES.candidates.map(({ id }) => id)]);
/** An assigned or reserved civilian model is never offered as a fighter, even if packed in future. */
export const isNpcModel = (id: string): boolean => nonFighterIds.has(id);
