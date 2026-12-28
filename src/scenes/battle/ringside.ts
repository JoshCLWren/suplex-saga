// Out on the floor: throwing a man there, following him, and the referee's count.
import { solesY } from '../shadow';
import { throwOutChance } from '../../systems/matchRules';
import { countLimit, nextCount } from '../../systems/ringside';
import { sound } from '../../systems/audio';
import type { CombatUnit } from './types';
import { THROW_OUT_STAMINA, GET_IN_STAMINA, THROWN_OUT_HP_SHARE } from './tuning';
import { applyUnitFacing, restingSpot, setIdleExpression } from './posing';
import { conditionOf } from './unitRules';
import { heaveOver, stayPut } from './overTheTop';
import { climbIn } from './climbIn';
import { recordFall } from './falls';
import { showFloatingText } from './effects';
import { wait } from './timing';
import type { EffectsBout } from './effects';
import type { FallsBout } from './falls';
import type { OverTheTopBout } from './overTheTop';
import type { ClimbInBout } from './climbIn';
import type { PosingBout } from './posing';
import type { TimingBout } from './timing';
import type { BattleScene } from '../BattleScene';
import { matchActors } from '../three/matchActors';

/** All this module may touch of the scene. */
export type RingsideBout = Pick<BattleScene, 'advanceTurn' | 'checkBattleEnd' | 'ringCount' | 'match3d'> &
  ClimbInBout &
  EffectsBout &
  FallsBout &
  OverTheTopBout &
  PosingBout &
  TimingBout;

/** Changes who is out on the floor. Anybody going through the ropes starts the count again. */
export function putOutside(bout: RingsideBout, u: CombatUnit, out: boolean): void {
  if (out) bout.outside.add(u.uid);
  else bout.outside.delete(u.uid);
  matchActors(bout.match3d)?.setOutside(u.team === 'player', out);
  u.waitingOutside = false;
  bout.ringCount = 0;
  bout.cameras.main.flash(220, 9, 11, 22);
  bout.layoutArena();
  for (const m of [...bout.players, ...bout.rivals]) {
    if (m.ko || m.activeSlot < 0 || !m.sprite) continue;
    bout.tweens.killTweensOf(m.sprite);
    const rest = restingSpot(bout, m);
    m.sprite.setPosition(rest.x, rest.y).setAngle(0);
    m.shadow?.setPosition(rest.x, solesY(m.sprite, m.homeY));
    applyUnitFacing(m);
    setIdleExpression(m);
  }
}

export async function throwOutside(bout: RingsideBout, attacker: CombatUnit, target: CombatUnit): Promise<void> {
  attacker.sta -= THROW_OUT_STAMINA;
  bout.phase = 'animating';
  const thrown = Math.random() < throwOutChance(conditionOf(target));
  // drag him to the ropes and heave: over he goes, or he hangs on and climbs back
  const actors = matchActors(bout.match3d);
  actors?.beginThrow(attacker.team === 'player');
  await heaveOver(bout, attacker, target, thrown);
  actors?.completeThrow(attacker.team === 'player', thrown);
  bout.stage.focus(null);
  if (!thrown) {
    // they stay by the ropes where they fought, not back across the ring
    stayPut(attacker, target);
    return bout.finishTurn(attacker);
  }
  sound.playSfx('sfx_crowd_pop', { volume: 0.9 });
  bout.logText = `${attacker.name.toUpperCase()} DUMPS ${target.name.toUpperCase()} OUT TO THE FLOOR!`;
  target.stance = 'down';
  target.stunned = 0;
  target.lieX = target.sprite?.x ?? 0;
  attacker.homeX = attacker.sprite?.x ?? attacker.homeX;
  target.lieFace = 'up';
  target.hp = Math.max(1, target.hp - Math.round(target.maxHp * THROWN_OUT_HP_SHARE));
  await wait(bout, 500);
  putOutside(bout, target, true);
  bout.emitSnapshot();
  await wait(bout, 900);
  bout.finishTurn(attacker);
}

export function goOutAfter(bout: RingsideBout, u: CombatUnit): void {
  u.sta = Math.max(0, u.sta - GET_IN_STAMINA);
  bout.logText = `${u.name} goes out after him!`;
  putOutside(bout, u, true);
  bout.emitSnapshot();
  bout.time.delayedCall(700, () => bout.finishTurn(u));
}

export function getInTheRing(bout: RingsideBout, u: CombatUnit): void {
  u.sta = Math.max(0, u.sta - GET_IN_STAMINA);
  bout.logText = `${u.name} climbs back into the ring!`;
  bout.phase = 'animating';
  putOutside(bout, u, false);
  bout.emitSnapshot();
  void climbIn(bout, u).then(() => bout.time.delayedCall(400, () => bout.finishTurn(u)));
}

/** Alone on the floor: he braces and dares the other man to come out. */
export function waitForHim(bout: RingsideBout, u: CombatUnit): void {
  u.waitingOutside = true;
  u.guarding = true;
  bout.logText = `${u.name} waits on the floor and dares him to come out!`;
  bout.emitSnapshot();
  bout.time.delayedCall(700, () => bout.advanceTurn());
}

/** The referee counts whoever is outside, once a turn. True if that settled the match. */
export function countThemOut(bout: RingsideBout): boolean {
  const limit = countLimit(bout.match);
  if (bout.outside.size === 0 || limit === null) return false;
  const { count, out } = nextCount(bout.ringCount, limit);
  bout.ringCount = count;
  matchActors(bout.match3d)?.countOut(count);
  const men = [...bout.players, ...bout.rivals].filter((m) => bout.outside.has(m.uid));
  showFloatingText(bout, bout.scale.width / 2, bout.lastTopHudSafeY + 60, `${count}!`, out ? '#ff6b6b' : '#ffd447');
  if (!out) return false;
  // both still out there is nobody's win, and a challenger who has not won has lost
  const gone = men.find((m) => m.team === 'player') ?? men[0];
  recordFall(
    bout,
    gone.team === 'player' ? 'rival' : 'player',
    gone,
    men.length > 1 ? 'Both men were counted out' : `${gone.name} was counted out`,
    'countout'
  );
  bout.logText = `${count}! ${gone.name.toUpperCase()} IS COUNTED OUT!`;
  return bout.checkBattleEnd();
}
