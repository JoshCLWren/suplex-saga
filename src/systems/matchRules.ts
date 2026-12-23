import type { LaunchKind, MatchDef } from '../types';

/**
 * How matches are won, as ruled on December 22, 2026 (game-design.md, section 5).
 * Everything here is pure so the rules can be tested without a running match.
 */

export type FinishRule = 'one_fall' | 'elimination' | 'over_the_top';
export type Side = 'player' | 'rival';

type RuleFlags = Partial<
  Pick<
    MatchDef,
    | 'isGauntlet'
    | 'isElimination'
    | 'isHardcore'
    | 'isSteelCage'
    | 'areaMatchType'
    | 'activeSlots'
    | 'rivalSlots'
  >
>;

/** How worn down a wrestler is. `down` means he ran out of health and is flat on the mat. */
export interface Condition {
  hpRatio: number;
  staRatio: number;
  down: boolean;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Turns the other side gets to finish a downed wrestler before he gets back up. */
export const DOWN_CHANCES = 2;
/** Health a downed wrestler recovers when he gets up or kicks out. */
export const GET_UP_HP_RATIO = 0.15;

export function getFinishRule(match: RuleFlags): FinishRule {
  if (match.isGauntlet) return 'over_the_top';
  return match.isElimination ? 'elimination' : 'one_fall';
}

/** Hardcore, cage and area matches have no disqualifications and no rope breaks. */
export function isNoDqMatch(match: RuleFlags): boolean {
  return Boolean(match.isHardcore || match.areaMatchType || match.isSteelCage);
}

export function getFinishRuleLabel(match: RuleFlags): string {
  const rule = getFinishRule(match);
  if (rule === 'over_the_top') return 'OVER THE TOP ROPE';
  return rule === 'elimination' ? 'ELIMINATION' : 'ONE FALL';
}

export function describeWinCondition(match: RuleFlags): string {
  const rule = getFinishRule(match);
  if (rule === 'over_the_top') {
    return 'Throw every rival over the top rope. Pins and tap-outs do not count.';
  }
  if (rule === 'elimination') {
    return 'Beat every rival. Each pin, tap-out or disqualification removes one wrestler.';
  }
  if (match.isSteelCage) return 'First pin, tap-out or escape over the cage wins. No disqualifications.';
  if (isNoDqMatch(match)) return 'First pin or tap-out wins. No disqualifications, no rope breaks.';
  const team = (match.activeSlots ?? 1) > 1 || (match.rivalSlots ?? 1) > 1 ? ' it for the whole team' : '';
  return `First pin or tap-out wins${team}. Get caught cheating and you lose.`;
}

export function getMatchWinner(state: {
  rule: FinishRule;
  /** Side that scored the deciding fall, escape or disqualification, if there was one. */
  fallWonBy: Side | null;
  playersLeft: number;
  rivalsLeft: number;
}): Side | null {
  if (state.rule === 'one_fall' && state.fallWonBy) return state.fallWonBy;
  if (state.rivalsLeft === 0) return 'player';
  if (state.playersLeft === 0) return 'rival';
  return null;
}

export function pinChance(c: Condition, opts: { everyoneTired?: boolean; feetOnRopes?: boolean } = {}): number {
  if (c.down) return opts.feetOnRopes ? 0.98 : 0.94;
  const base = 0.12 + (1 - c.hpRatio) * 0.55 + (1 - c.staRatio) * 0.32;
  return clamp(base + (opts.everyoneTired ? 0.22 : 0) + (opts.feetOnRopes ? 0.3 : 0), 0.08, 0.92);
}

export function tapOutChance(c: Condition, opts: { perfect?: boolean; specialist?: boolean } = {}): number {
  if (c.down) return 0.92;
  const worn = (1 - c.hpRatio) * 0.6 + (1 - c.staRatio) * 0.25 - 0.18;
  if (worn <= 0) return 0;
  return clamp((worn + (opts.perfect ? 0.08 : 0)) * (opts.specialist ? 1.3 : 1), 0, 0.85);
}

export function ropeBreakChance(match: RuleFlags, c: Condition): number {
  if (isNoDqMatch(match) || match.isGauntlet) return 0;
  return c.down ? 0.03 : clamp(0.04 + c.staRatio * 0.2, 0, 0.24);
}

export function throwOutChance(c: Condition): number {
  if (c.down) return 0.96;
  return clamp(0.24 + (1 - c.hpRatio) * 0.5 + (1 - c.staRatio) * 0.2, 0.18, 0.88);
}

/** A climb takes two successful turns: up the mesh, then over the top. */
export function climbChance(foe: Condition, overTheTop: boolean): number {
  if (foe.down) return 0.95;
  return clamp((overTheTop ? 0.3 : 0.45) + (1 - foe.hpRatio) * 0.45, 0, 0.9);
}

export function pullDownChance(puller: Condition): number {
  return puller.down ? 0 : clamp(0.4 + puller.staRatio * 0.4, 0, 0.8);
}

/** Only heels cheat, and only where the referee would care. */
export function rivalCheatChance(match: RuleFlags, styles: readonly string[]): number {
  if (isNoDqMatch(match) || match.isGauntlet) return 0;
  return styles.includes('Dirty Heel') ? 0.16 : 0;
}

export const RIVAL_CAUGHT_CHANCE = 0.3;

// --- Difficulty ---

export type Quality = 'perfect' | 'good' | 'miss';

/** Rivals start gentle and sharpen with every match the player wins. */
export function rivalEdge(wins: number): { damage: number; hp: number; perfect: number; miss: number } {
  return {
    damage: clamp(0.85 + wins * 0.025, 0.85, 1.15),
    hp: clamp(1 + wins * 0.015, 1, 1.2),
    perfect: clamp(0.06 + wins * 0.03, 0.06, 0.4),
    miss: clamp(0.3 - wins * 0.02, 0.1, 0.3),
  };
}

/**
 * Takes the top off huge hits, for both sides, so a match lasts long enough to have a story.
 * Bigger multipliers still hurt more; nobody goes from fresh to finished in one move.
 */
export function softenHit(dmg: number, maxHp: number): number {
  const ratio = dmg / maxHp;
  if (ratio <= 0.16) return dmg;
  return Math.round(maxHp * Math.min(0.36, 0.16 + (ratio - 0.16) * 0.2));
}

// --- Running the ropes and diving off the top ---

/** Chance a running or flying move hits nothing but mat. A man who is down cannot get out of the way. */
export function crashChance(launch: LaunchKind, foe: Condition, quality: Quality): number {
  if (foe.down) return 0;
  const base = launch === 'top_rope' ? 0.12 + foe.staRatio * 0.28 : 0.05 + foe.staRatio * 0.12;
  if (quality === 'perfect') return base * 0.2;
  return clamp(base + (quality === 'miss' ? 0.3 : 0), 0, 0.75);
}

/** Share of his own health a wrestler loses when he crashes. */
export const CRASH_DAMAGE: Record<LaunchKind, number> = { ropes: 0.06, top_rope: 0.14 };
