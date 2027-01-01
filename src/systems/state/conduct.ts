// Face and heel: morality, goals, and cheating.
import { adjustWrestlerMorality, getWrestlerMoralityProfile } from '../worldSimulation';
import type { GameStateManager } from '../gameState';
import type { DualGoalOffer, DualGoalOption, GoalRewardKind } from '../../types';

/** All this module may touch of the game state. */
export type ConductState = Pick<
  GameStateManager,
  'adjustMorality' | 'data' | 'ensureGoalOffer' | 'pushNews' | 'saveNow'
>;

export function getMoralityInfo(
  gs: ConductState,
  wrestlerId?: string
): {
  value: number;
  face: number;
  heel: number;
  label: string;
  color: string;
  isHeel: boolean;
  isFace: boolean;
} {
  const targetId = wrestlerId ?? gs.data.rosterIds[0];
  const w = gs.data.wrestlers[targetId];
  const face = w ? w.faceMeter : (gs.data.faceMeter ?? 0);
  const heel = w ? w.heelMeter : (gs.data.heelMeter ?? 0);
  const net = face - heel;
  const prof = w ? getWrestlerMoralityProfile(w) : { face, heel, label: 'NEUTRAL', color: '#cbd5e1' };

  return {
    value: net,
    face,
    heel,
    label: prof.label,
    color: prof.color,
    isHeel: heel > face && heel >= 10,
    isFace: face >= heel && face >= 10,
  };
}

/**
 * Shifts the separate Face or Heel meter on the lead wrestler (and mirrors to global HUD fields):
 * - Positive delta boosts Face/Babyface honor meter (0..100)
 * - Negative delta boosts Heel/Rule-Breaker heat meter (0..100)
 * Both meters rise independently, allowing a "Beloved Rule-Breaker" or "Honorable Villain"!
 */
export function adjustMorality(gs: ConductState, delta: number, reason?: string): number {
  const leadId = gs.data.rosterIds[0];
  if (delta > 0) {
    adjustWrestlerMorality(gs.data, leadId, delta, 0);
  } else if (delta < 0) {
    adjustWrestlerMorality(gs.data, leadId, 0, Math.abs(delta));
  }
  if (reason) {
    const tag = delta >= 0 ? `FACE +${delta}` : `HEEL +${Math.abs(delta)}`;
    gs.pushNews(`${tag}: ${reason}`);
  }
  void gs.saveNow();
  return gs.data.morality;
}

export function adjustIndividualMorality(
  gs: ConductState,
  wrestlerId: string,
  faceDelta: number,
  heelDelta: number
): void {
  adjustWrestlerMorality(gs.data, wrestlerId, faceDelta, heelDelta);
  void gs.saveNow();
}

type GoalDefinition = Omit<DualGoalOption, 'id' | 'alignment' | 'progress' | 'rewardKind' | 'rewardLabel'>;
type GoalReward = { kind: GoalRewardKind; label: string };

const CLEAN_VICTORY: GoalDefinition = {
  title: 'CLEAN VICTORY STREAK',
  description: 'Win 1 match cleanly without cheating.',
  kind: 'win_clean',
  target: 1,
  faceDelta: 14,
  heelDelta: 0,
};
const IRON_DISCIPLINE: GoalDefinition = {
  title: 'IRON DISCIPLINE',
  description: 'Complete 2 gym training sessions (Heavy Bag, Squat Rack, or Drills).',
  kind: 'train_sets',
  target: 2,
  faceDelta: 12,
  heelDelta: 0,
};
const GYM_GOALS: readonly GoalDefinition[] = [
  CLEAN_VICTORY,
  { ...IRON_DISCIPLINE, description: 'Complete 2 coach practices (one between matches).' },
];
const MATCH_REWARDS: readonly GoalReward[] = [
  { kind: 'salary_mult', label: '+15% MATCH SALARY' },
  { kind: 'stat_boost', label: '+3 STR & +3 GRP (ALL)' },
];
const pick = <T>(options: readonly T[]): T => options[Math.floor(Math.random() * options.length)];

/** A first-gym goal uses the existing win/training events and reward rules, without advertising
 * absent city/heel goals or larger stables. Preserve reachable partial saves and completed rewards. */
function ensureGymGoalOffer(gs: ConductState): DualGoalOffer {
  const old = gs.data.activeGoalOffer;
  const partial = old && !old.completed ? old.good : undefined;
  const sameGoal = partial && GYM_GOALS.find((g) => g.kind === partial.kind && g.target === partial.target);
  const validPartial = Boolean(
    sameGoal &&
    partial &&
    Number.isInteger(partial.progress) &&
    partial.progress >= 0 &&
    partial.progress < sameGoal.target
  );
  const definition = validPartial && sameGoal ? sameGoal : pick(GYM_GOALS);
  const previousReward = validPartial && partial && MATCH_REWARDS.find((r) => r.kind === partial.rewardKind);
  const reward = previousReward || pick(MATCH_REWARDS);
  if (
    validPartial &&
    previousReward &&
    old &&
    partial &&
    old.bad === null &&
    old.chosenAlignment === 'good' &&
    partial.description === definition.description &&
    partial.title === definition.title &&
    partial.faceDelta === definition.faceDelta &&
    partial.heelDelta === definition.heelDelta &&
    partial.rewardLabel === reward.label &&
    partial.alignment === 'good'
  )
    return old;

  const offer: DualGoalOffer = {
    good: {
      ...definition,
      id: validPartial && partial ? partial.id : `goal_good_${Date.now()}`,
      alignment: 'good',
      progress: validPartial && partial ? partial.progress : 0,
      rewardKind: reward.kind,
      rewardLabel: reward.label,
    },
    bad: null,
    chosenAlignment: 'good',
    completed: false,
  };
  gs.data.activeGoalOffer = offer;
  if (old && !old.completed && (!validPartial || !previousReward || old.chosenAlignment === 'bad')) {
    gs.pushNews('Career goal updated for the first gym. Earned rewards are unchanged.');
  }
  void gs.saveNow();
  return offer;
}

export function ensureGoalOffer(gs: ConductState, forceNew = false): DualGoalOffer {
  // No incomplete goal reroll in the first gym: the next goal follows completion.
  if (gs.data.gym) return ensureGymGoalOffer(gs);
  const open = gs.data.activeGoalOffer;
  if (!forceNew && open && !open.completed && open.bad) return open;

  const canUpgradeSize = (gs.data.maxRosterSize || 4) < 6;
  const rewardPool: GoalReward[] = [
    ...(canUpgradeSize ? [{ kind: 'stable_size' as const, label: '+1 MAX STABLE SIZE' }] : []),
    ...MATCH_REWARDS,
  ];
  const pickReward = () => pick(rewardPool);

  const goodPool: GoalDefinition[] = [
    CLEAN_VICTORY,
    IRON_DISCIPLINE,
    {
      title: 'LOCKER ROOM PEACEMAKER',
      description: 'Break up a fight & smooth things over between brawling wrestlers.',
      kind: 'break_up_fight',
      target: 1,
      faceDelta: 16,
      heelDelta: 0,
    },
  ];

  const badPool: Array<
    Omit<import('../../types').DualGoalOption, 'id' | 'alignment' | 'progress' | 'rewardKind' | 'rewardLabel'>
  > = [
    {
      title: 'HARDCORE MENACE',
      description: 'Swing a weapon (ground pickup or shop weapon) in combat 2 times.',
      kind: 'use_weapon',
      target: 2,
      faceDelta: 0,
      heelDelta: 14,
    },
    {
      title: 'NO-DQ DOMINANCE',
      description: 'Win 1 Hardcore, Steel Cage, or Area Street Fight match.',
      kind: 'win_hardcore',
      target: 1,
      faceDelta: 0,
      heelDelta: 14,
    },
  ];

  const gPick = goodPool[Math.floor(Math.random() * goodPool.length)];
  const bPick = badPool[Math.floor(Math.random() * badPool.length)];
  const gRew = pickReward();
  const bRew = pickReward();

  const offer: DualGoalOffer = {
    good: {
      ...gPick,
      id: `goal_good_${Date.now()}`,
      alignment: 'good',
      progress: 0,
      rewardKind: gRew.kind,
      rewardLabel: gRew.label,
    },
    bad: {
      ...bPick,
      id: `goal_bad_${Date.now()}`,
      alignment: 'bad',
      progress: 0,
      rewardKind: bRew.kind,
      rewardLabel: bRew.label,
    },
    chosenAlignment: null,
    completed: false,
  };
  gs.data.activeGoalOffer = offer;
  void gs.saveNow();
  return offer;
}

export function chooseGoal(gs: ConductState, alignment: 'good' | 'bad'): void {
  const offer = gs.ensureGoalOffer();
  const chosen = alignment === 'good' ? offer.good : offer.bad;
  if (!chosen || gs.data.gym) return;
  offer.chosenAlignment = alignment;
  gs.pushNews(`GOAL ACCEPTED (${alignment === 'good' ? 'FACE' : 'HEEL'}): ${chosen.title} -> ${chosen.rewardLabel}`);
  void gs.saveNow();
}

export function recordGoalProgress(
  gs: ConductState,
  kind: import('../../types').DualGoalOption['kind'],
  amount = 1
): string | null {
  const offer = gs.data.gym ? ensureGymGoalOffer(gs) : gs.data.activeGoalOffer;
  if (!offer || offer.completed) return null;

  // Allow progressing whichever goal matches (if player hasn't locked a choice yet, auto-locks on completion!)
  const candidates: Array<{ align: 'good' | 'bad'; opt: import('../../types').DualGoalOption }> = [];
  if (!offer.chosenAlignment || offer.chosenAlignment === 'good') {
    candidates.push({ align: 'good', opt: offer.good });
  }
  if (offer.bad && (!offer.chosenAlignment || offer.chosenAlignment === 'bad')) {
    candidates.push({ align: 'bad', opt: offer.bad });
  }

  let progressed = false;
  for (const { align, opt } of candidates) {
    if (opt.kind !== kind) continue;
    progressed = true;
    opt.progress = Math.min(opt.target, opt.progress + amount);
    if (opt.progress >= opt.target) {
      offer.chosenAlignment = align;
      offer.completed = true;
      gs.data.goalsCompleted += 1;
      let upgradeMsg = opt.rewardLabel;
      if (opt.rewardKind === 'stable_size') {
        gs.data.maxRosterSize = Math.min(6, (gs.data.maxRosterSize || 4) + 1);
        upgradeMsg = `MAX STABLE SIZE INCREASED TO ${gs.data.maxRosterSize}!`;
      } else if (opt.rewardKind === 'salary_mult') {
        gs.data.salaryMultiplier = Math.round(((gs.data.salaryMultiplier || 1.0) + 0.15) * 100) / 100;
        upgradeMsg = `MATCH SALARY MULTIPLIER NOW ${Math.round(gs.data.salaryMultiplier * 100)}%!`;
      } else {
        for (const id of gs.data.rosterIds) {
          const w = gs.data.wrestlers[id];
          if (w) {
            w.strike += 3;
            w.grapple += 3;
            w.bonusStrike += 3;
            w.bonusGrapple += 3;
          }
        }
        upgradeMsg = `ALL STABLEMATES GAINED +3 STRIKE & +3 GRAPPLE!`;
      }

      if (opt.faceDelta > 0) gs.adjustMorality(opt.faceDelta);
      if (opt.heelDelta > 0) gs.adjustMorality(-opt.heelDelta);

      const msg = `GOAL COMPLETE: ${opt.title}! ${upgradeMsg}`;
      gs.pushNews(msg);
      // Roll the next reachable goal (or the legacy dual-choice pair) right away.
      gs.ensureGoalOffer(true);
      void gs.saveNow();
      return msg;
    }
  }
  if (progressed || !gs.data.gym) void gs.saveNow();
  return null;
}

export function getRuleBreakerPayoutMultiplier(gs: ConductState): number {
  // Each Rule Breaker level reduces match cash payout by 10% (up to -50% at Lv 5) — pays to be a good guy!
  return Math.max(0.5, 1 - gs.data.ruleBreakerLevel * 0.1);
}

export function recordCheatSuccess(gs: ConductState): { leveledUp: boolean; newLevel: number; popLost: number } {
  gs.data.cheatCount += 1;
  gs.data.ruleBreakerXp += 1;
  gs.adjustMorality(-6);
  const prevLv = gs.data.ruleBreakerLevel;
  const nextLv = Math.min(5, Math.floor(gs.data.ruleBreakerXp / 2));
  gs.data.ruleBreakerLevel = nextLv;
  const popLost = 6;
  gs.data.popularity = Math.max(0, gs.data.popularity - popLost);
  if (nextLv > prevLv) {
    gs.pushNews(`RULE BREAKER LV ${nextLv}! Cheats are easier, but fans & payouts drop (-${nextLv * 10}% cash)!`);
  }
  void gs.saveNow();
  return { leveledUp: nextLv > prevLv, newLevel: nextLv, popLost };
}

export function recordCheatCaughtDQ(gs: ConductState): void {
  gs.data.popularity = Math.max(0, gs.data.popularity - 8);
  gs.adjustMorality(-8);
  gs.pushNews(`DISQUALIFIED! Caught cheating by the ref (-8 Popularity, +8 Heel)!`);
  void gs.saveNow();
}
