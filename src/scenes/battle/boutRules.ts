// What this kind of match allows.
import { canSpendStamina, spentTurnStamina } from './turnStamina';
import { type FinishRule, getFinishRule, isNoDqMatch } from '../../systems/matchRules';
import { canLeaveTheRing } from '../../systems/ringside';
import { groundMoveSpace, NO_GROUND_ROOM } from './groundedSpace';
import { reboundBonus } from './reboundRules';
import { whyNot } from '../../systems/moveRules';
import { playableSpecial } from './playableSpecial';
import type { MoveSpec } from '../../data/moves';
import { gameState } from '../../systems/gameState';
import { MANAGER_PLAY } from '../../systems/managerPlay';
import { getUnlockedTeamMoves } from '../../systems/relationships';
import type { CombatUnit, BattleUISnapshot } from './types';
import { moverOf, victimForMove } from './unitRules';
import type { BattleScene } from '../BattleScene';

/** Catch your breath is offered once it would give back at least this much stamina. */
const REST_MIN_GAIN = 10;

/** All this module may touch of the scene. */
export type BoutRulesBout = Pick<
  BattleScene,
  'floorProps' | 'hasRopes' | 'match' | 'outside' | 'players' | 'rivals' | 'splats'
>;

/** Partners wait on the apron in ring matches. Cages, streets and the Gauntlet have everyone inside. */
export function usesApron(bout: Pick<BoutRulesBout, 'match'>): boolean {
  return !bout.match.areaMatchType && !bout.match.isGauntlet && !bout.match.isSteelCage;
}

export function finishRule(bout: BoutRulesBout): FinishRule {
  return getFinishRule(bout.match);
}

export function hasRopes(bout: BoutRulesBout): boolean {
  return !bout.match.areaMatchType && bout.outside.size === 0;
}

export function isWeaponLegalInMatch(bout: BoutRulesBout): boolean {
  return isNoDqMatch(bout.match);
}

export function canGoOutside(bout: BoutRulesBout): boolean {
  if (gameState.data.gym) return false;
  const legal = (team: CombatUnit[]) => team.filter((u) => !u.ko && u.activeSlot >= 0 && !u.onApron).length;
  return canLeaveTheRing(bout.match, legal(bout.players), legal(bout.rivals));
}

export function canFleeMatch(bout: Pick<BoutRulesBout, 'match'>): boolean {
  // First-gym singles are booked sanctioned bouts, even with the old roving_ builder IDs.
  if (gameState.data.gym) return false;
  if (bout.match.isChampionship || bout.match.isDoubleCross || bout.match.isJailBreak || bout.match.isGauntlet) {
    return false;
  }
  return bout.match.id.startsWith('roving_') || Boolean(bout.match.areaMatchType);
}

export function partnersOf(bout: BoutRulesBout, u: CombatUnit): CombatUnit[] {
  return bout.players.filter((p) => p.uid !== u.uid && !p.ko && p.stance === 'up' && !p.climbing && p.activeSlot >= 0);
}

export function needs(u: CombatUnit, stamina: number, momentum = 0): string | undefined {
  if (u.sta < stamina) return `Needs ${stamina} stamina`;
  if (!canSpendStamina(u, stamina)) return `Needs ${stamina} stamina remaining this turn`;
  if (u.momentum < momentum) return `Needs ${momentum} momentum`;
  return undefined;
}

export function whyNotMove(
  bout: Pick<BoutRulesBout, 'hasRopes'> & Partial<Pick<BattleScene, 'stage'>>,
  u: CombatUnit,
  target: CombatUnit,
  move: MoveSpec
): string | null {
  const reason = whyNot(
    move,
    { ...moverOf(u), momentum: u.momentum + reboundBonus(u) },
    victimForMove(move, u, target),
    bout.hasRopes()
  );
  return (
    reason ??
    (!canSpendStamina(u, move.rules.stamina) ? `Needs ${move.rules.stamina} stamina remaining this turn` : null) ??
    (groundMoveSpace(bout.stage, u, target, move) === 'no-room' ? NO_GROUND_ROOM : null)
  );
}

/** Bruised ribs forbid showboating for either side. */
export function whyNotTaunt(u: Pick<CombatUnit, 'injury' | 'turnStamina'>): string | null {
  if (spentTurnStamina(u)) return 'Choose at the start of a turn';
  return u.injury === 'bruised_ribs' ? 'You are hurt' : null;
}

/** A fist is a fist: none of the Haymaker's own conditions, only a man standing in front of him. */
export function whyNotKnux(bout: BoutRulesBout, u: CombatUnit, target: CombatUnit): string | null {
  if (!playableSpecial('Haymaker')) return 'No match animation';
  if (target.stance !== 'up') return 'He must be standing';
  return needs(u, MANAGER_PLAY.knuxStamina) ?? null;
}

export function foodOnFloor(bout: BoutRulesBout): number {
  return bout.splats.length + bout.floorProps.filter((p) => p.name.startsWith('food_')).length;
}

/** Resting with his tank nearly full gained nothing (owner saw +0), so it is offered only when it helps. */
export function restIsPointless(u: CombatUnit): string | null {
  if (spentTurnStamina(u)) return 'Choose at the start of a turn';
  return u.maxSta - u.sta < REST_MIN_GAIN ? 'You are not tired' : null;
}

export function getBestUnlockedTeamMoveForUnit(
  bout: BoutRulesBout,
  attacker: CombatUnit | null
): BattleUISnapshot['unlockedTeamMove'] {
  // nobody can be doubled up on while the fight is out on the floor
  if (!attacker || attacker.team !== 'player' || bout.outside.size > 0) return null;
  const alivePartners = bout.players.filter((p) => p.uid !== attacker.uid && !p.ko && !p.down && p.activeSlot >= 0);
  if (alivePartners.length === 0) return null;

  let best: BattleUISnapshot['unlockedTeamMove'] = null;
  for (const partner of alivePartners) {
    const info = getUnlockedTeamMoves(gameState.data, attacker.templateId, partner.templateId);
    if (info.unlocked.length === 0) continue;
    const topMove = info.unlocked[info.unlocked.length - 1];
    if (!best || topMove.tier > best.tier || (topMove.tier === best.tier && info.chemistry > best.chemistry)) {
      best = {
        partnerUid: partner.uid,
        partnerName: partner.name,
        chemistry: info.chemistry,
        tier: topMove.tier,
        tierLabel: info.tierLabel,
        move: topMove,
      };
    }
  }
  return best;
}
