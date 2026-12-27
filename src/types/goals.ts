// The good and bad goals on offer.

export type GoalRewardKind = 'stable_size' | 'salary_mult' | 'stat_boost';

export interface DualGoalOption {
  id: string;
  alignment: 'good' | 'bad';
  title: string;
  description: string;
  kind: 'win_clean' | 'train_sets' | 'break_up_fight' | 'use_weapon' | 'win_hardcore';
  target: number;
  progress: number;
  faceDelta: number;
  heelDelta: number;
  rewardKind: GoalRewardKind;
  rewardLabel: string;
}

export interface DualGoalOffer {
  good: DualGoalOption;
  bad: DualGoalOption;
  chosenAlignment: 'good' | 'bad' | null;
  completed: boolean;
}
