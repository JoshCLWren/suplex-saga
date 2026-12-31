// The chair by the ring: a man out on the floor grabs it and swings, and the referee may see.
import { playableSpecial } from './playableSpecial';
import { WEAPON_CATALOG } from '../../data/roster';
import { gameState } from '../../systems/gameState';
import { isNoDqMatch, RIVAL_CAUGHT_CHANCE, rivalCheatChance } from '../../systems/matchRules';
import { disqualify, pickUp, refCatches, type CheatingBout } from './cheating';
import { WEAPON_POWER, WEAPON_STAMINA_DAMAGE } from './tuning';
import type { CombatUnit } from './types';
import type { BattleScene } from '../BattleScene';
import type { WeaponDef } from '../../types';

export const RIVAL_CHAIR_CHANCE = 0.25;

/** One swing a man: it buckles. Units are made new for every bout. */
const swung = new WeakSet<CombatUnit>();

/** Out on the floor beside a real ring: an ordinary match or a hardcore one. */
export function atRingside(bout: Pick<BattleScene, 'match' | 'outside'>, u: CombatUnit): boolean {
  return bout.outside.has(u.uid) && !bout.match.areaMatchType && !bout.match.isGauntlet;
}

export function canGrabChair(bout: Pick<BattleScene, 'match' | 'outside'>, u: CombatUnit): boolean {
  return atRingside(bout, u) && !swung.has(u);
}

/** Whether a rival goes for it this turn. A clean one never does where it breaks the rules. */
export function rivalGrabsChair(bout: Pick<BattleScene, 'match' | 'outside'>, u: CombatUnit): boolean {
  const willing = isNoDqMatch(bout.match) || rivalCheatChance(bout.match, u.styles) > 0;
  return canGrabChair(bout, u) && willing && Math.random() < RIVAL_CHAIR_CHANCE;
}

/** Your manager keeping the referee busy makes this less likely for your man. */
export function chairCaught(bout: CheatingBout, u: CombatUnit): boolean {
  if (isNoDqMatch(bout.match) || bout.blind === u.team) return false;
  return u.team === 'player' ? refCatches(bout) : Math.random() < RIVAL_CAUGHT_CHANCE;
}

export async function swingChair(bout: CheatingBout, attacker: CombatUnit, target: CombatUnit): Promise<void> {
  if (!playableSpecial('Folding Chair')) return;
  swung.add(attacker);
  await swingRingside(bout, attacker, target, WEAPON_CATALOG.folding_chair);
}

/** One swing of something found at ringside, and whatever the referee makes of it. */
export async function swingRingside(
  bout: CheatingBout,
  attacker: CombatUnit,
  target: CombatUnit,
  found: WeaponDef
): Promise<void> {
  const move = playableSpecial(found.name);
  if (!move) return;
  const legal = isNoDqMatch(bout.match);
  const caught = chairCaught(bout, attacker);
  await pickUp(bout, attacker, found.name, legal ? 'grabs' : 'pulls out');
  const landed = await bout.performMove(attacker, target, move, {
    name: found.name,
    power: WEAPON_POWER.base + found.brutality * WEAPON_POWER.perBrutality,
    weapon: found.name,
  });
  if (landed === true) target.sta = Math.max(0, target.sta - WEAPON_STAMINA_DAMAGE);
  attacker.holding = undefined;
  const yours = attacker.team === 'player';
  if (yours) gameState.adjustMorality(legal ? -3 : -8);
  if (caught) return disqualify(bout, attacker);
  if (yours && !legal) {
    bout.cheatedInMatch = true;
    gameState.recordCheatSuccess();
  }
  bout.finishTurn(attacker);
}
