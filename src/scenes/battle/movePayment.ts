import type { MoveSpec } from '../../data/moves';
import { debitStaminaUpTo } from './turnStamina';
import { reboundPrice } from './reboundRules';
import type { CombatUnit } from './types';

type Wallet = Pick<
  CombatUnit,
  'sta' | 'turnStamina' | 'momentum' | 'tauntBuff' | 'ropeRebound' | 'hp' | 'stance' | 'ko' | 'held' | 'down'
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
  const restoreStamina = free ? undefined : debitStaminaUpTo(wrestler, rules.stamina);
  if (!free) {
    wrestler.momentum = Math.max(0, wrestler.momentum - reboundPrice(wrestler, rules.momentum));
  }
  wrestler.ropeRebound = undefined;
  return () => {
    restoreStamina?.();
    Object.assign(wrestler, before);
  };
}
