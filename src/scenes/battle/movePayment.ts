import type { MoveSpec } from '../../data/moves';
import { reboundPrice } from './reboundRules';
import type { CombatUnit } from './types';

type Wallet = Pick<
  CombatUnit,
  'sta' | 'momentum' | 'tauntBuff' | 'ropeRebound' | 'hp' | 'stance' | 'ko' | 'held' | 'down'
>;

/** Pay for an accepted animation once, before playback. Only a physical no-room
 * refusal rolls it back. A miss, block or hit keeps the same payment. */
export function payMove(
  wrestler: Wallet,
  rules: Pick<MoveSpec['rules'], 'stamina' | 'momentum'>,
  free = false
): () => void {
  const before = {
    sta: wrestler.sta,
    momentum: wrestler.momentum,
    tauntBuff: wrestler.tauntBuff,
    ropeRebound: wrestler.ropeRebound,
  };
  if (!free) {
    wrestler.sta = Math.max(0, wrestler.sta - rules.stamina);
    wrestler.momentum = Math.max(0, wrestler.momentum - reboundPrice(wrestler, rules.momentum));
  }
  wrestler.ropeRebound = undefined;
  return () => Object.assign(wrestler, before);
}
