// The lock itself: whether a move holds him, and letting it go.
import type { MoveSpec } from '../../data/moves';
import { sound } from '../../systems/audio';
import type { CombatUnit } from './types';
import { bodyX } from './unitRules';
import { goHome, leave, setIdleExpression } from './posing';
import { showFloatingText } from './effects';
import type { EffectsBout } from './effects';
import type { PosingBout } from './posing';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type HoldLockBout = Pick<BattleScene, 'hold' | 'logText'> & EffectsBout & PosingBout;

/** A hold locks on rather than finishing there, unless it is put on a man who was already beaten. */
export function holdsOn(bout: HoldLockBout, target: CombatUnit, move: MoveSpec): boolean {
  return move.group === 'hold' && !bout.match.isGauntlet && !target.down;
}

export function releaseHold(bout: HoldLockBout, say?: string): void {
  const hold = bout.hold;
  if (!hold) return;
  bout.hold = null;
  hold.on.held = false;
  bout.stage.unlock();
  hold.by.stance = 'up';
  if (!hold.on.ko) leave(hold.on, hold.move);
  // the stage left both in the hold's last picture; nobody else puts them back (a man stayed arched after a break)
  for (const u of [hold.by, hold.on])
    if (!u.ko) {
      setIdleExpression(u);
      goHome(bout, u, 220);
    }
  if (say) bout.logText = say;
}

export function breakAtTheRopes(bout: HoldLockBout, target: CombatUnit): void {
  sound.playSfx('sfx_crowd_pop', { volume: 0.55 });
  showFloatingText(bout, bodyX(target), target.homeY - target.visibleHeight * 0.6, 'ROPE BREAK!', '#38d9ff');
  bout.logText = `ROPE BREAK! ${target.name} gets a hand on the ropes and the ref forces the break!`;
}
