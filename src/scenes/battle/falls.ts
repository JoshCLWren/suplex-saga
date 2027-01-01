// Every way a man goes down or leaves the match, and whether that ends it.
import Phaser from 'phaser';
import { GET_UP_HP_RATIO, isBrawl, type Side } from '../../systems/matchRules';
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import type { InjuryKind } from '../../types';
import { type CombatUnit, getInjuryLabel } from './types';
import { bodyX } from './unitRules';
import { finishRule } from './boutRules';
import { releaseHold } from './holdLock';
import { setIdleExpression, standUp } from './posing';
import { showFloatingText } from './effects';
import { GET_UP_STAMINA, INJURY, MAX_HYPE } from './tuning';
import type { BoutRulesBout } from './boutRules';
import type { EffectsBout } from './effects';
import type { HoldLockBout } from './holdLock';
import type { PosingBout } from './posing';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type FallsBout = Pick<
  BattleScene,
  | 'crowdHype'
  | 'fallWonBy'
  | 'finishText'
  | 'lastFall'
  | 'ringCount'
  | 'totalTurns'
  | 'wonByCountout'
  | 'wonByDisqualification'
> &
  BoutRulesBout &
  EffectsBout &
  HoldLockBout &
  PosingBout;

/** Out of health is not a loss. He drops, and somebody still has to beat him. */
export function knockDown(bout: FallsBout, target: CombatUnit): void {
  target.hp = 0;
  target.guarding = false;
  target.climbing = false;
  if (!target.down) target.downChances = 0;
  if (target.stance !== 'down') target.lieX = target.spatialContinuity ? bodyX(target) : target.homeX;
  target.down = true;
  target.stance = 'down';
  setIdleExpression(target);
  sound.playSfx('sfx_crowd_pop', { volume: 0.85 });
  showFloatingText(bout, target.lieX || target.homeX, target.homeY - target.visibleHeight * 0.6, 'DOWN!', '#ffd447');
  const next = bout.match.isGauntlet ? 'THROW HIM OUT!' : isBrawl(bout.match) ? '' : 'COVER HIM!';
  bout.logText = `${target.name.toUpperCase()} IS DOWN!${target.team === 'rival' ? ` ${next}` : ''}`;
}

export function getBackUp(bout: FallsBout, u: CombatUnit): void {
  u.down = false;
  u.downChances = 0;
  u.hp = Math.max(1, Math.round(u.maxHp * GET_UP_HP_RATIO));
  u.sta = Math.min(u.maxSta, u.sta + GET_UP_STAMINA);
  standUp(bout, u);
}

export function recordFall(
  bout: FallsBout,
  winner: Side,
  loser: CombatUnit,
  finishText: string,
  kind: 'pin' | 'tap' | 'passout' | 'dq' | 'throw' | 'ko' | 'quit' | 'countout',
  by?: CombatUnit
): void {
  if (bout.hold && (bout.hold.by === loser || bout.hold.on === loser)) void releaseHold(bout, undefined, true);
  if (kind === 'passout') {
    loser.outCold = true;
    loser.stance = 'down';
    loser.lieX = bodyX(loser);
    setIdleExpression(loser); // preserve the actual retained native endpoint and its face
  }
  loser.hp = 0;
  loser.down = false;
  loser.climbing = false;
  loser.ko = true;
  if (kind === 'ko') loser.outCold = true;
  loser.activeSlot = -1;
  bout.finishText = finishText;
  bout.lastFall = { winner: by, loser, kind };
  const lastOfHisSide = (loser.team === 'player' ? bout.players : bout.rivals).every((u) => u.ko);
  if (finishRule(bout) === 'one_fall') bout.fallWonBy = winner;
  if (finishRule(bout) === 'one_fall' || lastOfHisSide) {
    bout.wonByDisqualification = kind === 'dq';
    bout.wonByCountout = kind === 'countout';
  } else if (bout.outside.delete(loser.uid) && bout.outside.size === 0) {
    // the match goes on without him: he is not out there for his partner to be counted against
    bout.ringCount = 0;
  }
}

export function rollInjury(bout: FallsBout, target: CombatUnit, dmg: number): void {
  if (bout.match.practice) return;
  const mine = target.team === 'player';
  if (target.hp <= 0 || target.injury || (mine && bout.totalTurns < INJURY.safeTurns)) return;
  if (dmg < target.maxHp * (mine ? INJURY.hitShare.mine : INJURY.hitShare.theirs)) return;
  const base = mine && gameState.getAverageLevel() <= INJURY.rookieLevel ? INJURY.chance.rookie : INJURY.chance.other;
  if (Math.random() >= base + (mine && gameState.data.activeManagerId === 'coach_kowal' ? INJURY.kowalExtra : 0))
    return;
  injure(bout, target);
}

export function injure(bout: FallsBout, u: CombatUnit): void {
  const injuries: InjuryKind[] = ['sprained_wrist', 'tweaked_back', 'sore_shoulder', 'bruised_ribs'];
  u.injury = injuries[Math.floor(Math.random() * injuries.length)];
  showFloatingText(bout, bodyX(u), u.homeY - u.visibleHeight * 0.8, 'INJURED!', '#ff4757');
  bout.logText += ` INJURY: ${u.name} suffered ${getInjuryLabel(u.injury)}!`;
}

export function addCrowdHype(bout: FallsBout, delta: number): void {
  // no crowd at a brawl: nobody to cheer, no hype bonus
  if (isBrawl(bout.match)) return;
  bout.crowdHype = Phaser.Math.Clamp(bout.crowdHype + delta, 0, MAX_HYPE);
}
