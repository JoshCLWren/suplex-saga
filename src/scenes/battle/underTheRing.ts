// Under the ring apron: a man out on the floor reaches in and swings whatever he comes out with.
import { playableSpecial } from './playableSpecial';
import { whyNotMove } from './boutRules';
import { WEAPON_CATALOG } from '../../data/roster';
import { isNoDqMatch, rivalCheatChance } from '../../systems/matchRules';
import type { CheatingBout } from './cheating';
import { atRingside, swingRingside } from './ringsideChair';
import type { CombatUnit } from './types';
import type { BattleScene } from '../BattleScene';

export const UNDER_THE_RING = ['trash_lid', 'bamboo_cane', 'wooden_plank', 'metal_pipe'] as const;
export const RIVAL_REACH_CHANCE = 0.2;

/** One reach a man. Units are made new for every bout. */
const reached = new WeakSet<CombatUnit>();

export function canReachUnder(bout: Pick<BattleScene, 'match' | 'outside'>, u: CombatUnit): boolean {
  return atRingside(bout, u) && !reached.has(u);
}

/** Whether a rival goes for it this turn. A clean one never does where it breaks the rules. */
export function rivalReachesUnder(bout: Pick<BattleScene, 'match' | 'outside'>, u: CombatUnit): boolean {
  const willing = isNoDqMatch(bout.match) || rivalCheatChance(bout.match, u.styles) > 0;
  return canReachUnder(bout, u) && willing && Math.random() < RIVAL_REACH_CHANCE;
}

export function underOptions(bout: Pick<CheatingBout, 'hasRopes'>, attacker: CombatUnit, target: CombatUnit) {
  return UNDER_THE_RING.flatMap((id) => {
    const weapon = WEAPON_CATALOG[id];
    const move = playableSpecial(weapon.name);
    return move && !whyNotMove(bout, attacker, target, move) ? [{ weapon, move }] : [];
  });
}

export async function reachUnder(bout: CheatingBout, attacker: CombatUnit, target: CombatUnit): Promise<void> {
  const options = underOptions(bout, attacker, target);
  if (!options.length) return;
  const found = options[Math.floor(Math.random() * options.length)].weapon;
  reached.add(attacker);
  await swingRingside(bout, attacker, target, found);
}
