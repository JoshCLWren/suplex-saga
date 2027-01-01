// The lock itself: whether a move holds him, and letting it go.
import type { MoveSpec } from '../../data/moves';
import { isNoDqMatch } from '../../systems/matchRules';
import { nativeRopeContact } from '../stage/nativeRopeContact';
import { REF } from '../../data/refereeAsset';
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

export function releaseHold(bout: HoldLockBout, say?: string, fast = false, returnHome = true): Promise<void> {
  const hold = bout.hold;
  if (!hold) return Promise.resolve();
  bout.hold = null;
  hold.on.held = false;
  const pending = bout.stage.unlock(fast);
  hold.by.stance = 'up';
  if (say) bout.logText = say;
  const settle = () => {
    if (!hold.on.ko) leave(hold.on, hold.move);
    for (const u of [hold.by, hold.on])
      if (!u.ko) {
        setIdleExpression(u);
        if (returnHome) goHome(bout, u, 220);
      }
  };
  // A fast/legacy release is synchronous, including the fall recording path. A native tail owns both bodies until done.
  if (pending) return pending.then(settle);
  settle();
  return Promise.resolve();
}

/** Actual held pose, not the odds of reaching a distant rope. Legacy matches
 * and rules without rope breaks retain their prior resolution. */
export function physicalRopeBreak(
  bout: { match: Parameters<typeof isNoDqMatch>[0]; hasRopes(): boolean },
  attacker: CombatUnit,
  target: CombatUnit,
  move: string
): boolean {
  return (
    nativeRopeContact(attacker, target, move) && !isNoDqMatch(bout.match) && !bout.match.isGauntlet && bout.hasRopes()
  );
}

export function breakAtTheRopes(bout: HoldLockBout, target: CombatUnit, physical = false): void {
  sound.playSfx('sfx_crowd_pop', { volume: 0.55 });
  showFloatingText(bout, bodyX(target), target.homeY - target.visibleHeight * 0.6, 'ROPE BREAK!', '#38d9ff');
  if (physical) bout.stage.refereeShows(REF.WAVE);
  bout.logText = physical
    ? `ROPE BREAK! ${target.name} is against the ropes and the ref forces the break!`
    : `ROPE BREAK! ${target.name} gets a hand on the ropes and the ref forces the break!`;
}
