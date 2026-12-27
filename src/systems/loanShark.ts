// The loan shark in the bank: cash now, half as much again back within three of your matches (#220).
import type { MatchDef, SaveData } from '../types';

export const LOAN_AMOUNTS = [100, 300] as const;
export const LOAN_MATCHES = 3;
/** A street fight with his man: a roving one, so you may still walk away from it. */
export const COLLECTOR_ID = 'roving_shark_';

const played = (data: SaveData): number => data.wins + data.losses;

export const owedBack = (amount: number): number => Math.round(amount * 1.5);
export const matchesLeft = (data: SaveData): number => Math.max(0, (data.loan?.dueAt ?? 0) - played(data));
export const loanOverdue = (data: SaveData): boolean => Boolean(data.loan) && matchesLeft(data) === 0;
export const isCollectorMatch = (match: Pick<MatchDef, 'id'>): boolean => match.id.startsWith(COLLECTOR_ID);

/** One loan at a time. */
export function borrow(data: SaveData, amount: (typeof LOAN_AMOUNTS)[number]): boolean {
  if (data.loan) return false;
  data.cash += amount;
  data.loan = { owed: owedBack(amount), dueAt: played(data) + LOAN_MATCHES };
  return true;
}

/** Pays as much of the debt as your pocket holds; says how much that was. */
export function payBack(data: SaveData): number {
  if (!data.loan) return 0;
  const paid = Math.max(0, Math.min(data.cash, data.loan.owed));
  data.cash -= paid;
  data.loan.owed -= paid;
  if (data.loan.owed === 0) data.loan = undefined;
  return paid;
}

/**
 * Once a result is in, after the usual winnings or losses. Lose to his man and he takes what you
 * owe out of your pocket. Whatever is still owed then gets three more matches.
 */
export function settleShark(
  gs: { data: SaveData; pushNews(line: string): void },
  match: Pick<MatchDef, 'id'>,
  won: boolean
): void {
  if (!isCollectorMatch(match) || !gs.data.loan) return;
  const taken = won ? 0 : payBack(gs.data);
  if (taken > 0) gs.pushNews(`The loan shark's man took $${taken} out of your pocket.`);
  if (!gs.data.loan) return;
  gs.data.loan.dueAt = played(gs.data) + LOAN_MATCHES;
  gs.pushNews(`You still owe the loan shark $${gs.data.loan.owed}. You have ${LOAN_MATCHES} more matches.`);
}

/** Who he sends: anybody outside your stable who is free to fight. */
export function pickCollector(
  data: SaveData,
  ids: readonly string[],
  isAway: (id: string) => boolean,
  roll: number
): string | null {
  const free = ids.filter((id) => !data.rosterIds.includes(id) && !isAway(id));
  return free[Math.floor(roll * free.length)] ?? null;
}
