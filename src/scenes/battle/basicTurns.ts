import { reactCrowd } from './hallCrowd';
// Turns that are not moves.
import { debitStaminaUpTo, spentTurnStamina } from './turnStamina';
import { CLIMB_POST_STAMINA, REST_STAMINA, TAUNT_MOMENTUM } from '../../systems/moveRules';
import { banter } from '../../data/banter';
import { sound } from '../../systems/audio';
import { POSE } from '../../systems/paperDoll';
import type { CombatUnit } from './types';
import { addCrowdHype } from './falls';
import { bodyX, gainMomentum } from './unitRules';
import { restingSpot, setIdleExpression, standUp } from './posing';
import { say, showFloatingText } from './effects';
import type { EffectsBout } from './effects';
import type { FallsBout } from './falls';
import type { PosingBout } from './posing';
import type { BattleScene } from '../BattleScene';
import { HYPE } from './tuning';
import { canFleeMatch, whyNotTaunt } from './boutRules';
import { climbNativePost } from './climbPost';

/** All this module may touch of the scene. */
export type BasicTurnsBout = Pick<BattleScene, 'advanceTurn' | 'emitSnapshot' | 'returnToDojo' | 'phase'> &
  EffectsBout &
  FallsBout &
  PosingBout;

export function climbPost(bout: BasicTurnsBout, u: CombatUnit): void {
  if (u.spatialContinuity && u.sprite && bout.stage.ring.nativeDepth) {
    void climbNativePost(bout, u);
    return;
  }
  debitStaminaUpTo(u, CLIMB_POST_STAMINA);
  u.stance = 'top';
  bout.logText = `${u.name} climbs the turnbuckle!`;
  bout.emitSnapshot();
  u.sprite?.setAngle(0).setFrame(POSE.OVERHEAD);
  const rest = restingSpot(bout, u);
  const settle = () => {
    setIdleExpression(u);
    sound.playSfx('sfx_crowd_pop', { volume: 0.5 });
    bout.time.delayedCall(260, () => bout.advanceTurn());
  };
  if (!u.sprite) return settle();
  bout.tweens.add({
    targets: u.sprite,
    x: rest.x,
    y: rest.y,
    duration: 520,
    ease: 'Sine.easeInOut',
    onComplete: settle,
  });
}

export function rest(bout: BasicTurnsBout, u: CombatUnit): void {
  if (spentTurnStamina(u)) {
    bout.logText = `${u.name} ends the turn.`;
    bout.emitSnapshot();
    bout.time.delayedCall(360, () => bout.advanceTurn());
    return;
  }
  u.guarding = true;
  const gain = Math.min(u.maxSta - u.sta, REST_STAMINA);
  u.sta += gain;
  if (u.stance === 'top') standUp(bout, u);
  setIdleExpression(u);
  if (u.team === 'player') sound.playSfx('sfx_menu_confirm');
  bout.logText = `${u.name} covers up and catches his breath. +${gain} stamina`;
  showFloatingText(bout, bodyX(u), u.homeY - u.visibleHeight * 0.8, `+${gain} STAMINA`, '#ffd447');
  bout.emitSnapshot();
  bout.time.delayedCall(720, () => bout.advanceTurn());
}

export function taunt(bout: BasicTurnsBout, u: CombatUnit): void {
  if (whyNotTaunt(u)) return;
  reactCrowd(bout, 'taunt');
  u.tauntBuff = true;
  gainMomentum(u, TAUNT_MOMENTUM);
  if (u.team === 'player') addCrowdHype(bout, HYPE.taunt);
  u.sprite?.setFrame(POSE.TAUNT);
  sound.playSfx('sfx_crowd_pop');
  bout.logText = `${u.name} plays to the crowd! +${TAUNT_MOMENTUM} momentum`;
  showFloatingText(bout, bodyX(u), u.homeY - u.visibleHeight * 0.8, `+${TAUNT_MOMENTUM} MOMENTUM`, '#ffd447');
  bout.emitSnapshot();
  void say(bout, u, banter('taunt'), 1100);
  bout.time.delayedCall(1150, () => {
    setIdleExpression(u);
    bout.advanceTurn();
  });
}

export function flee(bout: BasicTurnsBout, u: CombatUnit): void {
  if (!canFleeMatch(bout)) return;
  sound.playSfx('sfx_menu_move');
  bout.logText = `${u.name} runs for it and gets away!`;
  showFloatingText(bout, u.homeX, u.homeY - u.visibleHeight * 0.8, 'ESCAPED!', '#38d9ff');
  bout.emitSnapshot();
  bout.time.delayedCall(620, () => bout.returnToDojo());
}
