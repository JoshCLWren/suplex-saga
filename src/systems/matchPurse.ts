// Shared settlement and booking preview, with no state writes.
import type { SaveData } from '../types';

export const DIRECT_SINGLES_PURSE = 120;

type PurseState = Pick<SaveData, 'salaryMultiplier' | 'activeManagerId' | 'titles'>;
export function victoryPurse(data: PurseState, base: number, ruleBreakerMultiplier: number, eliminationCash = 0) {
  const belts = [data.titles.singles, data.titles.tag, data.titles.trios].filter(Boolean).length;
  const championBonusCash = belts > 0 ? Math.round(base * (0.4 + (belts - 1) * 0.15)) : 0;
  const salary = data.salaryMultiplier || 1;
  const beforeManager = Math.max(
    20,
    Math.round(Math.round((base + eliminationCash + championBonusCash) * salary) * ruleBreakerMultiplier)
  );
  const manager = data.activeManagerId;
  const cashEarned =
    manager === 'eddie_vane'
      ? Math.round(beforeManager * 1.35)
      : manager === 'glamour_gus'
        ? Math.max(15, Math.round(beforeManager * 0.6))
        : beforeManager;
  return {
    cashEarned,
    championBonusCash,
    salaryPct: Math.round(salary * 100),
    ruleBreakerPenaltyPct: Math.round((1 - ruleBreakerMultiplier) * 100),
    managerCashPct: manager === 'eddie_vane' ? 35 : manager === 'glamour_gus' ? -40 : 0,
  };
}

export function defeatStake(cash: number): number {
  return cash > 0 ? Math.min(cash, Math.max(25, Math.round(cash * 0.25))) : 0;
}

/** Extra popularity for a clean win before the first Rule Breaker level. */
export function cleanWinBonus(ruleBreakerLevel: number, cheated: boolean): number {
  return !cheated && ruleBreakerLevel === 0 ? 3 : 0;
}
