import type { CombatUnit } from './types';
import type { BattleScene } from '../BattleScene';
// An action budget is still ordinary stamina: no action points or action count.
// Its ceiling scales with conditioning and Speed, but does not make a learned
// expensive move permanently unreachable on a slow wrestler.
export const TURN_STAMINA_TUNING = {
  maxStaminaShare: 1 / 3,
  speedPerStamina: 4,
} as const;

export interface TurnStamina {
  /** The available stamina at the beginning of this turn, after its one breather. */
  initial: number;
  remaining: number;
}
export interface StaminaWallet {
  sta: number;
  turnStamina?: TurnStamina;
}
type Conditioning = StaminaWallet & { maxSta: number; spd: number };

export function turnStaminaCeiling(unit: Pick<Conditioning, 'maxSta' | 'spd'>, highestReadyCost: number): number {
  return Math.min(
    unit.maxSta,
    Math.max(highestReadyCost, Math.ceil(unit.maxSta * TURN_STAMINA_TUNING.maxStaminaShare)) +
      Math.floor(unit.spd / TURN_STAMINA_TUNING.speedPerStamina)
  );
}

/** Called once after dequeuing a new turn, never after an action continuation. */
export function beginStaminaTurn(unit: Conditioning, highestReadyCost: number): void {
  const initial = Math.min(unit.sta, turnStaminaCeiling(unit, highestReadyCost));
  unit.turnStamina = { initial, remaining: initial };
}

export function availableStamina(unit: StaminaWallet): number {
  return Math.min(unit.sta, unit.turnStamina?.remaining ?? unit.sta);
}

export function canSpendStamina(unit: StaminaWallet, cost: number): boolean {
  return cost >= 0 && availableStamina(unit) >= cost;
}

export function debitStamina(unit: StaminaWallet, cost: number): boolean {
  if (!canSpendStamina(unit, cost)) return false;
  unit.sta -= cost;
  if (unit.turnStamina) unit.turnStamina = { ...unit.turnStamina, remaining: unit.turnStamina.remaining - cost };
  return true;
}

export function spentTurnStamina(unit: Pick<StaminaWallet, 'turnStamina'>): boolean {
  const budget = unit.turnStamina;
  return Boolean(budget && budget.remaining < budget.initial);
}

/** Shared payment transaction including the turn allowance. Victim stamina
 * loss is deliberately not a second action cost. Legacy forced escapes may
 * still exhaust the tank; those are terminal, not a way to chain actions. */
export function debitStaminaUpTo(unit: StaminaWallet, cost: number): () => void {
  const before = unit.sta;
  const budget = unit.turnStamina;
  const charged = Math.min(availableStamina(unit), Math.max(0, cost));
  debitStamina(unit, charged);
  return () => {
    unit.sta = before;
    if (budget) unit.turnStamina = budget;
  };
}

type PaidActionBout = Pick<BattleScene, 'finishTurn'> & Partial<Pick<BattleScene, 'resumePaidAction'>>;
/** Legacy callers and narrow test fixtures still use their existing terminal
 * handler. Every ordinary live BattleScene owns the continuation method. */
export function finishPaidAction(bout: PaidActionBout, actor: CombatUnit): void {
  if (actor.turnStamina && bout.resumePaidAction) bout.resumePaidAction(actor);
  else bout.finishTurn(actor);
}
