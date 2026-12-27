// Who a man running in can reach (#173).
import type { CombatUnit } from './types';

/** On his feet and in the ring. */
export const canBeHit = (u: CombatUnit): boolean => !u.ko && !u.down && u.activeSlot >= 0 && !u.onApron;
