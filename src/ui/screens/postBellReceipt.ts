import type { BattleUISnapshot } from '../../scenes/battle/types';

type Moment = NonNullable<NonNullable<BattleUISnapshot['result']>['postMatchMoment']>;

/** The match is settled. Report only the actual recorded conduct and current
 * future payout modifier, not a predicted arrest/fine or another deduction. */
export function postBellReceipt(
  moment: Moment | undefined,
  payoutMultiplier: number,
  settledPenaltyPct?: number
): string {
  const hits = moment?.postBellAttacks ?? 0;
  if (!moment || !hits) return 'Illegal attacks cost reputation and future pay; your win and purse are final.';
  const signed = (n: number) => (n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0');
  const penalty = Math.round((1 - payoutMultiplier) * 100);
  return `${hits} hit${hits === 1 ? '' : 's'} · ${signed(moment.heelDelta ?? 0)} Heel · ${signed(moment.popDelta)} Pop${settledPenaltyPct !== undefined && penalty !== settledPenaltyPct ? ' · future pay −' + penalty + '%' : ''}`;
}
