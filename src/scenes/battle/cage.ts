// Steel cage only: climbing out, dragging a man off it, and using it on him.
import { climbChance, pullDownChance } from '../../systems/matchRules';
import { getMove } from '../../data/moves';
import { sound } from '../../systems/audio';
import { POSE } from '../../systems/paperDoll';
import type { CombatUnit } from './types';
import { CLIMB_STAMINA, CAGE, CAGE_INJURY_CHANCE, PULL_DOWN_DAMAGE, CAGE_RECOIL_FLOOR } from './tuning';
import { bodyX, conditionOf } from './unitRules';
import { climbRise, setIdleExpression } from './posing';
import { injure, knockDown } from './falls';
import { showFloatingText, spawnImpactBurst } from './effects';
import type { EffectsBout } from './effects';
import type { FallsBout } from './falls';
import type { PosingBout } from './posing';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type CageBout = Pick<BattleScene, 'advanceTurn' | 'emitSnapshot' | 'finishTurn' | 'performMove'> &
  EffectsBout &
  FallsBout &
  PosingBout;

export function executeClimb(bout: CageBout, u: CombatUnit): void {
  const foes = (u.team === 'player' ? bout.rivals : bout.players).filter((f) => !f.ko && f.activeSlot >= 0);
  const foe = foes.find((f) => !f.down) ?? foes[0];
  if (!foe) {
    bout.advanceTurn();
    return;
  }
  const overTheTop = u.climbing;
  const success = Math.random() < climbChance(conditionOf(foe), overTheTop);
  u.sta = Math.max(0, u.sta - CLIMB_STAMINA);
  bout.logText = overTheTop
    ? `${u.name} REACHES FOR THE TOP OF THE CAGE!`
    : `${u.name} starts climbing the steel cage!`;
  bout.emitSnapshot();
  sound.playSfx('sfx_hit', { volume: 0.5 });
  u.sprite?.setFrame(POSE.OVERHEAD);
  const riseTo = u.homeY - climbRise(bout, u) * (overTheTop ? 1.9 : 1);

  const settle = () => {
    if (!success) {
      u.climbing = false;
      sound.playSfx('sfx_timing_miss');
      showFloatingText(bout, u.homeX, u.homeY - 115, 'SLIPPED!', '#ff7675');
      bout.logText = `${u.name} loses his grip and drops back into the cage!`;
      bout.emitSnapshot();
      bout.finishTurn(u);
      return;
    }
    if (!overTheTop) {
      u.climbing = true;
      bout.logText = `${u.name} is halfway up the cage! One more climb and he's out!`;
      bout.emitSnapshot();
      bout.time.delayedCall(420, () => bout.advanceTurn());
      return;
    }
    u.climbing = false;
    bout.fallWonBy = u.team;
    bout.lastFall = { winner: u, loser: foe, kind: 'escape' };
    bout.finishText = `${u.name} escaped the steel cage`;
    sound.playSfx('sfx_crowd_pop', { volume: 0.95 });
    showFloatingText(bout, u.homeX, u.homeY - 125, 'ESCAPED!', '#ffd447');
    bout.logText = `${u.name.toUpperCase()} IS OVER THE TOP AND OUT OF THE CAGE!!`;
    bout.emitSnapshot();
    bout.time.delayedCall(700, () => {
      u.sprite?.setPosition(u.homeX, u.homeY);
      bout.advanceTurn();
    });
  };
  if (u.sprite) {
    bout.tweens.add({ targets: u.sprite, y: riseTo, duration: 520, ease: 'Sine.easeInOut', onComplete: settle });
  } else {
    settle();
  }
}

/** A man on the cage has to be dragged down before anything else can be done to him. */
export function pullDownClimber(bout: CageBout, attacker: CombatUnit, target: CombatUnit): boolean {
  if (!target.climbing) return false;
  const pulled = Math.random() < pullDownChance(conditionOf(attacker));
  bout.logText = `${attacker.name} grabs ${target.name}'s boot...`;
  bout.emitSnapshot();
  const resolve = () => {
    if (!pulled) {
      showFloatingText(bout, target.homeX, target.homeY - 120, 'KICKED AWAY!', '#38d9ff');
      bout.logText = `${target.name} kicks ${attacker.name} away and hangs on to the cage!`;
      bout.emitSnapshot();
      bout.finishTurn(attacker);
      return;
    }
    target.climbing = false;
    const land = () => {
      const dmg = Math.max(PULL_DOWN_DAMAGE.floor, Math.round(target.maxHp * PULL_DOWN_DAMAGE.hpShare));
      target.hp = Math.max(0, target.hp - dmg);
      sound.playSfx('sfx_slam');
      bout.cameras.main.shake(200, 0.014);
      spawnImpactBurst(bout, target.homeX, target.homeY - 18, 0xcbd5e8, 18);
      showFloatingText(bout, target.homeX, target.homeY - 115, `-${dmg} PULLED DOWN!`, '#ff4757');
      bout.logText = `${attacker.name} DRAGS ${target.name} OFF THE CAGE!`;
      if (target.hp <= 0) knockDown(bout, target);
      target.stance = 'down';
      target.lieX = target.homeX;
      target.sprite?.setFrame(POSE.FLAT);
      bout.emitSnapshot();
      bout.time.delayedCall(320, () => {
        setIdleExpression(target);
        bout.finishTurn(attacker);
      });
    };
    if (target.sprite) {
      bout.tweens.add({
        targets: target.sprite,
        y: target.homeY,
        duration: 170,
        ease: 'Cubic.easeIn',
        onComplete: land,
      });
    } else {
      land();
    }
  };
  if (attacker.sprite) {
    attacker.sprite.setFrame(POSE.OVERHEAD);
    const dir = attacker.team === 'player' ? 1 : -1;
    bout.tweens.add({
      targets: attacker.sprite,
      x: target.homeX - dir * target.visibleHeight * 0.25,
      y: target.homeY,
      duration: 240,
      onComplete: resolve,
    });
  } else {
    resolve();
  }
  return true;
}

export async function cageMove(
  bout: CageBout,
  attacker: CombatUnit,
  target: CombatUnit,
  kind: 'cage_slam' | 'cage_dive'
): Promise<void> {
  const c = CAGE[kind];
  attacker.sta = Math.max(0, attacker.sta - c.stamina);
  attacker.momentum = Math.max(0, attacker.momentum - c.momentum);
  const landed = await bout.performMove(attacker, target, getMove(c.move), {
    name: c.name,
    power: c.power,
    free: true,
    special: true,
  });
  if (landed === true) {
    const recoil = Math.max(CAGE_RECOIL_FLOOR, Math.round(attacker.maxHp * c.recoil));
    attacker.hp = Math.max(1, attacker.hp - recoil);
    spawnImpactBurst(bout, bodyX(target), target.homeY - 30, 0xcbd5e8, 14);
    showFloatingText(bout, bodyX(attacker), attacker.homeY - attacker.visibleHeight * 0.6, `-${recoil}`, '#ffa94d');
    if (!attacker.injury && Math.random() < CAGE_INJURY_CHANCE[kind]) injure(bout, attacker);
    bout.emitSnapshot();
  }
  bout.finishTurn(attacker);
}
