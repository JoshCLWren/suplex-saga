// Weapons, dirty tricks and the referee who may see them.
import { isNoDqMatch, RIVAL_CAUGHT_CHANCE } from '../../systems/matchRules';
import { refSeesChance } from '../../systems/moveRules';
import { banter } from '../../data/banter';
import { playableSpecial } from './playableSpecial';
import { WEAPON_CATALOG } from '../../data/roster';
import { sound } from '../../systems/audio';
import { POSE } from '../../systems/paperDoll';
import { gameState } from '../../systems/gameState';
import { REF } from '../MoveStage';
import type { CombatUnit } from './types';
import { applyUnitFacing } from './posing';
import { bodyX } from './unitRules';
import { recordFall } from './falls';
import { say, showFloatingText } from './effects';
import { wait, walk } from './timing';
import {
  WEAPON_STAMINA_DAMAGE,
  LOW_BLOW_STAMINA_DAMAGE,
  WEAPON_POWER,
  LOW_BLOW_POWER,
  REF_DISTRACTION,
} from './tuning';
import type { EffectsBout } from './effects';
import type { FallsBout } from './falls';
import type { TimingBout } from './timing';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type CheatingBout = Pick<
  BattleScene,
  | 'hasRopes'
  | 'blind'
  | 'cheatedInMatch'
  | 'emitSnapshot'
  | 'finishTurn'
  | 'isWeaponLegalInMatch'
  | 'performMove'
  | 'phase'
> &
  EffectsBout &
  FallsBout &
  TimingBout;

export function refCatches(bout: CheatingBout): boolean {
  if (isNoDqMatch(bout.match) || bout.blind === 'player') return false;
  const mgr = gameState.data.activeManagerId;
  const bonus =
    mgr === 'viper_vance' ? REF_DISTRACTION.viper_vance : mgr === 'eddie_vane' ? REF_DISTRACTION.eddie_vane : 0;
  return Math.random() < refSeesChance(gameState.data.ruleBreakerLevel, bonus);
}

export async function swingWeapon(
  bout: CheatingBout,
  attacker: CombatUnit,
  target: CombatUnit,
  weaponUid: string
): Promise<void> {
  const owned = gameState.data.weapons.find((w) => w.uid === weaponUid);
  const def = owned && WEAPON_CATALOG[owned.weaponId];
  const move = def && playableSpecial(def.name);
  if (!owned || owned.durability <= 0 || !def || !move) return;
  const legal = bout.isWeaponLegalInMatch();
  const caught = refCatches(bout);
  await pickUp(bout, attacker, def.name, legal ? 'grabs' : 'pulls out');
  const landed = await bout.performMove(attacker, target, move, {
    name: def.name,
    power: WEAPON_POWER.base + def.brutality * WEAPON_POWER.perBrutality,
    weapon: def.name,
  });
  if (landed === true) target.sta = Math.max(0, target.sta - WEAPON_STAMINA_DAMAGE);
  const used = gameState.consumeWeaponUse(weaponUid);
  if (used.broken) {
    attacker.holding = undefined;
    showFloatingText(
      bout,
      bodyX(attacker),
      attacker.homeY - attacker.visibleHeight,
      `${def.name.toUpperCase()} BROKE!`,
      '#ff8a47'
    );
  }
  gameState.adjustMorality(legal ? -3 : -8);
  if (caught) return disqualify(bout, attacker);
  if (!legal) {
    bout.cheatedInMatch = true;
    gameState.recordCheatSuccess();
  }
  bout.finishTurn(attacker);
}

/** He bends down for it and comes up holding it, so nobody wonders where it came from. */
export async function pickUp(bout: CheatingBout, u: CombatUnit, weapon: string, verb: string): Promise<void> {
  if (u.holding === weapon || !u.sprite) {
    u.holding = weapon;
    return;
  }
  bout.phase = 'animating';
  bout.logText = `${u.name} ${verb} a ${weapon}!`;
  bout.emitSnapshot();
  const prop = bout.floorProps.find((p) => p.name === weapon && p.sprite.visible);
  const at = prop
    ? { x: prop.sprite.x, y: prop.sprite.y }
    : { x: u.sprite.x, y: Math.max(u.homeY, bout.ringBox.bottom - 2) };
  await walk(bout, u, at.x, at.y, 600);
  u.sprite.setFrame(POSE.EXHAUSTED);
  await wait(bout, 300);
  prop?.sprite.setVisible(false);
  u.holding = weapon;
  if (prop) await walk(bout, u, u.homeX, u.homeY, 600);
  applyUnitFacing(u);
  u.sprite.setFrame(POSE.IDLE);
  sound.playSfx('sfx_hit', { volume: 0.4 });
  await say(bout, u, banter('weapon'), 900);
}

export async function lowBlow(bout: CheatingBout, attacker: CombatUnit, target: CombatUnit): Promise<void> {
  const move = playableSpecial('Low Blow');
  if (!move) return;
  const viper = gameState.data.activeManagerId === 'viper_vance';
  const caught =
    attacker.team === 'player'
      ? refCatches(bout)
      : !isNoDqMatch(bout.match) && bout.blind !== 'rival' && Math.random() < RIVAL_CAUGHT_CHANCE;
  const landed = await bout.performMove(attacker, target, move, {
    power: attacker.team === 'player' && viper ? LOW_BLOW_POWER.viper : LOW_BLOW_POWER.plain,
  });
  if (landed === true) target.sta = Math.max(0, target.sta - LOW_BLOW_STAMINA_DAMAGE);
  if (caught) return disqualify(bout, attacker);
  if (attacker.team === 'player') {
    bout.cheatedInMatch = true;
    gameState.recordCheatSuccess();
  }
  bout.finishTurn(attacker);
}

/** The referee saw it. He says so in the ring, and the cheater is out of the match. */
export async function disqualify(bout: CheatingBout, cheater: CombatUnit, deferConduct = false): Promise<void> {
  if (cheater.team === 'player' && !deferConduct) gameState.recordCheatCaughtDQ();
  const x = bodyX(cheater);
  const side = x > bout.stage.refereeX ? -1 : 1;
  bout.stage.focus({ x, y: cheater.homeY - cheater.visibleHeight / 2, spread: cheater.visibleHeight });
  await bout.stage.refereeTo(x + side * cheater.visibleHeight * 0.7, cheater.homeY, REF.POINT, 320, side > 0);
  sound.playSfx('sfx_timing_miss');
  showFloatingText(bout, x, cheater.homeY - cheater.visibleHeight, 'DISQUALIFIED!', '#ff4757');
  bout.logText = `THE REF SAW IT! ${cheater.name.toUpperCase()} IS DISQUALIFIED!`;
  recordFall(
    bout,
    cheater.team === 'player' ? 'rival' : 'player',
    cheater,
    `${cheater.name} was disqualified for cheating`,
    'dq'
  );
  bout.emitSnapshot();
  await wait(bout, 900);
  bout.finishTurn(cheater);
}
