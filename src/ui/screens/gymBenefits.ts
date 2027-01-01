import type { CombatUnit } from '../../scenes/battle/types';
import type { DualGoalOption, SaveData } from '../../types';
import { conditioningStamina } from '../../systems/gymDrills';

export function gymGoalReward(goal: DualGoalOption): string {
  const reward =
    goal.rewardKind === 'salary_mult'
      ? '+15% of base match pay on future wins'
      : goal.rewardKind === 'stat_boost'
        ? '+3 strike and +3 grapple permanently'
        : goal.rewardLabel;
  return reward + ' · +' + goal.faceDelta + ' sportsmanship (Face)';
}

/** Display persisted career benefits, not hypothetical rewards or temporary conditioning. */
export function earnedGymBenefits(data: SaveData): string {
  const hero = data.wrestlers[data.rosterIds[0]];
  const salary = Math.round((data.salaryMultiplier || 1) * 100);
  return `Career benefits: ${salary}% base win pay · +${hero?.bonusStrike ?? 0} strike · +${hero?.bonusGrapple ?? 0} grapple`;
}

/** The actual booked fighter max stamina includes the current conditioning allowance. */
export function gymConditioningReceipt(
  data: SaveData,
  unit: Pick<CombatUnit, 'templateId' | 'maxSta'>
): string | undefined {
  const stamina = conditioningStamina(data, unit.templateId);
  if (stamina <= 0) return undefined;
  return `Conditioning +${stamina} stamina · ${unit.maxSta} max this match. Expires when the bout ends, not on booking.`;
}
