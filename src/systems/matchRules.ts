import type { MatchDef } from '../types';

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
  if (match.areaMatchType) return 'Knock him out or make him give up. No referee, no pins.';
  if (match.isSteelCage) return 'First pin, tap-out or escape over the cage wins. No disqualifications.';
  if (isNoDqMatch(match)) return 'First pin or tap-out wins. No disqualifications, no rope breaks.';
  const team = (match.activeSlots ?? 1) > 1 || (match.rivalSlots ?? 1) > 1 ? ' it for the whole team' : '';
  return `First pin or tap-out wins${team}. Get caught cheating and you lose.`;
}

/** The announcement for a match with no referee, where nothing else tells the player it is over. */
export function callTheFinish(kind: 'ko' | 'quit', winner: string, loser: string): { title: string; why: string } {
  return kind === 'ko'
    ? { title: `${winner.toUpperCase()} WINS BY KNOCKOUT!`, why: `${loser} is out cold. There is no referee out here: the last man standing wins.` }
    : { title: `${loser.toUpperCase()} GIVES UP!`, why: `${winner} wins. There is no referee out here: when a man quits, it is over.` };
}

export function getMatchWinner(state: {
  rule: FinishRule;
  /** Side that scored the deciding fall, escape or disqualification, if there was one. */
  fallWonBy: Side | null;
  playersLeft: number;
  rivalsLeft: number;
  /** A battle royal: losing your own man does not settle it while others are still fighting. */
  lastManStanding?: boolean;
}): Side | null {
  if (state.rule === 'one_fall' && state.fallWonBy) return state.fallWonBy;
  if (state.rivalsLeft === 0) return 'player';
  if (state.playersLeft === 0) return state.lastManStanding && state.rivalsLeft > 1 ? null : 'rival';
  return null;
}

export function pinChance(c: Condition, opts: { everyoneTired?: boolean; feetOnRopes?: boolean; rolledUp?: boolean } = {}): number {
  if (c.down) return opts.feetOnRopes ? 0.98 : 0.94;
  const base = 0.04 + (1 - c.hpRatio) * 0.42 + (1 - c.staRatio) * 0.24;
  return clamp(base + (opts.everyoneTired ? 0.22 : 0) + (opts.feetOnRopes ? 0.3 : 0) + (opts.rolledUp ? 0.1 : 0), 0.08, 0.92);
}

export function tapOutChance(c: Condition, opts: { specialist?: boolean } = {}): number {
  if (c.down) return 0.92;
  // Nobody quits while he still has plenty of health; a hold has to be earned first
  if (c.hpRatio > 0.42) return 0;
  const worn = 0.06 + (0.42 - c.hpRatio) * 1.45 + (1 - c.staRatio) * 0.15;
  return clamp(worn * (opts.specialist ? 1.3 : 1), 0, 0.85);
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
  return styles.includes('Dirty Heel') ? 0.1 : 0;
}

export const RIVAL_CAUGHT_CHANCE = 0.22;

// --- Difficulty ---

/** Rivals start gentle and sharpen with every match the player wins. */
export function rivalEdge(wins: number): { damage: number; hp: number } {
  return {
    damage: clamp(1.02 + wins * 0.035, 1.02, 1.55),
    hp: clamp(1.04 + wins * 0.03, 1.04, 1.5),
  };
}

/**
 * Takes the top off huge hits, for both sides, so a match lasts long enough to have a story.
 * Bigger multipliers still hurt more; nobody goes from fresh to finished in one move.
 */
export function softenHit(dmg: number, maxHp: number, cap = 0.27): number {
  const ratio = dmg / maxHp;
  if (ratio <= 0.12) return dmg;
  return Math.round(maxHp * Math.min(cap, 0.12 + (ratio - 0.12) * 0.2));
}

/** The most health one move may take, as a share of the whole. Bigger moves may take more. */
export function hitCap(power: number): number {
  return clamp(0.14 + power * 0.12, 0.2, 0.38);
}

/** Share of his own health a wrestler loses when he throws himself at a man who moves. */
export const CRASH_DAMAGE = { running: 0.06, diving: 0.14 } as const;

/** Turns a man wrestles before he tags a partner. */
export const TURNS_BEFORE_TAG = 2;

/**
 * One pass of turns. The two sides always alternate, however many men each has left, so a bigger team
 * gets fresher men and not more turns. The shorter side's men go again.
 */
export function alternateTurns(first: string[], second: string[]): string[] {
  if (first.length === 0 || second.length === 0) return [...first, ...second];
  const order: string[] = [];
  for (let i = 0; i < Math.max(first.length, second.length); i++) {
    order.push(first[i % first.length], second[i % second.length]);
  }
  return order;
}

export interface TagMan {
  uid: string;
  onApron: boolean;
  /** On his feet and free to walk to his corner. */
  canLeave: boolean;
  turnsIn: number;
}

/** Who wrestles his side's next turn: the man in the ring, or the next partner if he is due a tag. */
export function manForTurn(team: TagMan[]): string | null {
  if (team.length === 0) return null;
  const at = team.findIndex((m) => !m.onApron);
  if (at < 0) return team[0].uid;
  const legal = team[at];
  if (team.length === 1 || !legal.canLeave || legal.turnsIn < TURNS_BEFORE_TAG) return legal.uid;
  return team[(at + 1) % team.length].uid;
}

export type MatchStars = 1 | 2 | 3 | 4 | 5;

/** How good the match was to watch: close, varied, long enough and loud. Five stars should be rare. */
export function rateMatch(m: {
  crowdHype: number;
  winnerHpRatio: number;
  /** How many times both sides have had a go. */
  exchanges: number;
  differentMoves: number;
  nearFalls: number;
}): MatchStars {
  let score = 0;
  score += Math.min(1, m.crowdHype / 100);
  score += m.winnerHpRatio <= 0.25 ? 1 : m.winnerHpRatio <= 0.5 ? 0.5 : 0;
  score += m.exchanges >= 8 ? 1 : m.exchanges >= 5 ? 0.5 : 0;
  score += Math.min(1, m.differentMoves / 9);
  score += Math.min(1, m.nearFalls * 0.5);
  return Math.max(1, Math.min(5, Math.floor(score + 0.25))) as MatchStars;
}

// --- Fights outside the ring ---

/** Brawls and street fights have no pins and no referee: they end by knockout or by a man giving up. */
export function isBrawl(match: RuleFlags): boolean {
  return Boolean(match.areaMatchType);
}

/** Odds a badly hurt man quits after being hit. Nobody quits with a quarter of his health left. */
export function giveUpChance(c: Condition): number {
  if (c.down || c.hpRatio > 0.25) return 0;
  return clamp(0.08 + (0.25 - c.hpRatio) * 1.4 + (1 - c.staRatio) * 0.12, 0, 0.5);
}

/** A pinned man's extra go at getting a shoulder up, by struggling. Tired men have little left. */
export function struggleChance(staRatio: number): number {
  return clamp(0.04 + staRatio * 0.16, 0, 0.2);
}
