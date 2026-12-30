import { matchFiles } from '../data/moveFile/catalogue';
import type { InjuryKind } from '../types';
import type { MoveGroup, MoveSpec, Stance } from '../data/moves';
import { KNOCK_OFF, SECOND_WIND } from '../scenes/battle/tuning';
import { isKnockOff } from './knockOff';

/**
 * What a move costs, when it is allowed and how likely it is to land. There is no timing game: picking the
 * right move for the moment decides it. Everything here is pure so the rules can be tested without a match.
 */

export interface Mover {
  sta: number;
  maxSta: number;
  momentum: number;
  injury: InjuryKind | null;
  onTop: boolean;
}

export interface Victim {
  stance: Stance;
  hpRatio: number;
  staRatio: number;
}

export const MAX_MOMENTUM = 100;
export const START_MOMENTUM = 10;
/** Stamina that comes back at the start of each of a wrestler's own turns. */
export const TURN_BREATHER = 7;
export const REST_STAMINA = 32;
export const TAUNT_MOMENTUM = 25;
export const CLIMB_POST_STAMINA = 5;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const NEEDS_FOE: Record<Stance, string> = {
  up: 'He must be standing',
  back: 'Get behind him first',
  down: 'He must be down',
  top: 'He must be on the top rope',
};

const LOCKED_BY: Record<InjuryKind, (m: MoveSpec) => boolean> = {
  sprained_wrist: (m) => m.group === 'strike',
  tweaked_back: (m) => m.group === 'grapple' || m.group === 'behind',
  sore_shoulder: (m) => m.rules.momentum >= 25,
  bruised_ribs: () => false,
};

/** Why this move cannot be done right now, in words for the menu, or null when it can. */
export function whyNot(move: MoveSpec, me: Mover, foe: Victim, ropes = true): string | null {
  if (matchFiles.get(move.id)?.status === 'draft') return 'Not ready for matches';
  const r = move.rules;
  if (!ropes && (move.group === 'running' || move.group === 'diving' || move.group === 'toprope'))
    return 'No ropes here';
  if (me.injury && LOCKED_BY[me.injury](move)) return 'You are hurt';
  if (me.onTop !== (move.group === 'diving')) return me.onTop ? 'Climb down first' : 'Climb the turnbuckle first';
  if (!r.foe.includes(foe.stance)) return NEEDS_FOE[r.foe[0]];
  if (foe.hpRatio * 100 > r.foeHealthMax) return `His health must be under ${r.foeHealthMax}%`;
  if (me.sta < r.stamina) return `Needs ${r.stamina} stamina`;
  if ((me.sta / me.maxSta) * 100 < r.myStaminaMin) return `Needs your stamina over ${r.myStaminaMin}%`;
  if (me.momentum < r.momentum) return `Needs ${r.momentum} momentum`;
  return null;
}

/** A climb spends this turn; the next own turn always restores TURN_BREATHER, capped at max stamina.
 * The exchange-end second wind also occurs before the next action if that wrestler has no slot left this exchange.
 * A legal dive may still be interrupted by the opponent. Do not lock out a dive the ordinary turn recovery can fund,
 * or offer a climb that cannot pay any known dive against the current stance even with that breath. */
export function postAction(
  moves: readonly MoveSpec[],
  me: Mover,
  foe: Victim,
  nextExchange = false
): { key: 'post' | 'down'; locked: string | null } {
  if (me.onTop) return { key: 'down', locked: null };
  if (me.sta < CLIMB_POST_STAMINA) return { key: 'post', locked: `Needs ${CLIMB_POST_STAMINA} stamina` };
  const dives = moves.filter((move) => move.group === 'diving' && move.rules.foe.includes(foe.stance));
  const afterClimb = me.sta - CLIMB_POST_STAMINA;
  const wind = nextExchange && afterClimb <= SECOND_WIND.atOrUnder ? SECOND_WIND.gain : 0;
  const perched = { ...me, onTop: true, sta: Math.min(me.maxSta, afterClimb + wind + TURN_BREATHER) };
  const reasons = dives.map((move) => {
    const reason = whyNot(move, perched, foe);
    if (!reason || !reason.includes('stamina')) return reason;
    const need = Math.max(move.rules.stamina, Math.ceil((me.maxSta * move.rules.myStaminaMin) / 100));
    if (need > me.maxSta) return reason;
    if (nextExchange) return `Needs ${need} stamina on the turnbuckle`;
    return `Needs ${Math.max(CLIMB_POST_STAMINA, need + CLIMB_POST_STAMINA - TURN_BREATHER)} stamina before climbing`;
  });
  return {
    key: 'post',
    locked: reasons.some((reason) => reason === null) ? null : (reasons[0] ?? 'Knock him down first'),
  };
}

const BASE_ODDS: Record<MoveGroup, number> = {
  strike: 0.95,
  grapple: 0.93,
  behind: 0.96,
  ground: 0.96,
  hold: 0.96,
  running: 0.9,
  diving: 0.86,
  toprope: 0.8,
  weapon: 0.93,
};

/** What an empty tank takes off the chance to land; part empty takes part of it. */
export const TIRED_COST = 0.3;

/**
 * Chance the move lands. A fresh man fights off big moves, a worn-down one cannot. Being tired yourself
 * hurts, and so does doing the same thing again and again.
 */
export function landChance(move: MoveSpec, me: Pick<Mover, 'sta' | 'maxSta'>, foe: Victim, repeats = 0): number {
  const alert = foe.staRatio * 0.5 + foe.hpRatio * 0.5;
  const helpless = foe.hpRatio <= 0;
  if (helpless) return 0.98;
  if (isKnockOff(move)) return KNOCK_OFF.chance;
  const seesIt = foe.stance === 'down' || foe.stance === 'back' ? 0.35 : 1;
  const ambition = 0.1 + Math.max(0, move.rules.power - 0.8) * 0.36;
  const tired = (1 - me.sta / me.maxSta) * TIRED_COST;
  const learned = Math.min(3, Math.max(0, move.group === 'strike' ? repeats - 1 : repeats)) * 0.17;
  return clamp(BASE_ODDS[move.group] - alert * ambition * seesIt - tired - learned, 0.1, 0.98);
}

/** Momentum for landing a move. Big moves already spent theirs, so cheap ones build it fastest. */
export function momentumGain(move: MoveSpec): number {
  if (move.rules.momentum >= 25) return 0;
  return move.group === 'strike' || move.group === 'ground' ? 9 : 7;
}

/** Chance a man who was put down or turned around pulls himself together in time to use his turn. */
export function recoverChance(c: { hpRatio: number; staRatio: number }): number {
  return clamp(0.35 + c.hpRatio * 0.35 + c.staRatio * 0.2, 0.35, 0.85);
}

/** Chance a downed man moves before the man climbing over him can jump: less than if he were left alone. */
export function escapeFromTopChance(c: { hpRatio: number; staRatio: number }): number {
  return recoverChance(c) * 0.5;
}

/** Chance the referee sees a cheat. Practice and a crooked manager bring it down. */
export function refSeesChance(ruleBreakerLevel: number, managerBonus = 0): number {
  return clamp(0.42 - ruleBreakerLevel * 0.05 - managerBonus * 1.5, 0.08, 0.42);
}
