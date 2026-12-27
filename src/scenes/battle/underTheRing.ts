// Under the ring apron: a man out on the floor reaches in and swings whatever he comes out with.
import { getMove } from '../../data/moves';
import { WEAPON_CATALOG } from '../../data/roster';
import { isNoDqMatch, rivalCheatChance } from '../../systems/matchRules';
import type { MoveSpec } from '../../data/moves/format';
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

/** What comes out: `roll` runs from 0 up to 1. */
export const foundUnder = (roll: number) => WEAPON_CATALOG[UNDER_THE_RING[Math.floor(roll * UNDER_THE_RING.length)]];

/** The swing that costs most, so he is never offered a reach he can't afford to finish. */
export function dearestUnder(): MoveSpec {
  return UNDER_THE_RING.map((id) => getMove(WEAPON_CATALOG[id].name)).reduce((a, b) =>
    b.rules.stamina > a.rules.stamina ? b : a
  );
}

export async function reachUnder(bout: CheatingBout, attacker: CombatUnit, target: CombatUnit): Promise<void> {
  reached.add(attacker);
  await swingRingside(bout, attacker, target, foundUnder(Math.random()));
}
