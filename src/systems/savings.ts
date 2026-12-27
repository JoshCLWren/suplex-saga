// Money left with the bank teller: muggings and bail only ever take what is in your pocket.
import type { SaveData } from '../types';

export const SAVINGS_STEP = 50;

export const savingsOf = (data: SaveData): number => data.savings ?? 0;

/** Hands the teller up to `amount`; says how much went over the counter. */
export function deposit(data: SaveData, amount: number): number {
  const moved = Math.max(0, Math.min(amount, data.cash));
  data.cash -= moved;
  data.savings = savingsOf(data) + moved;
  return moved;
}

/** Takes up to `amount` back out; says how much came over the counter. */
export function withdraw(data: SaveData, amount: number): number {
  const moved = Math.max(0, Math.min(amount, savingsOf(data)));
  data.savings = savingsOf(data) - moved;
  data.cash += moved;
  return moved;
}
