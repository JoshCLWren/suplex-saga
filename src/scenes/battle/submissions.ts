// Turns taken inside a locked hold: wrench it, tap, fight out, or break it up.
import {
  breakFreeChance,
  escapeChoice,
  HOLD_COST,
  reverseChance,
  wrenchDamage,
  type Escape,
} from '../../systems/holds';
import { ropeBreakChance, tapOutChance } from '../../systems/matchRules';
import type { MoveSpec } from '../../data/moves';
import { sound } from '../../systems/audio';
import type { CombatUnit } from './types';
import { bodyX, conditionOf, knownMoves, specialist } from './unitRules';
import { breakAtTheRopes, releaseHold } from './holdLock';
import { recordFall } from './falls';
import { showFloatingText } from './effects';
import type { EffectsBout } from './effects';
import type { FallsBout } from './falls';
import type { HoldLockBout } from './holdLock';
import type { BattleScene } from '../BattleScene';
import { WRENCH_STAMINA_SHARE, ROPE_HOLD_BREAK_FLOOR } from './tuning';

/** All this module may touch of the scene. */
export type SubmissionsBout = Pick<BattleScene, 'advanceTurn' | 'emitSnapshot' | 'finishTurn' | 'takeTurnWith'> &
  EffectsBout &
  FallsBout &
  HoldLockBout;

/** He cannot take any more, or says so. */
export function submit(bout: SubmissionsBout, how: 'taps out' | 'passes out'): void {
  const { by, on, name } = bout.hold!;
  // he taps while still caught in it; the hold lets go after (owner, December 26: tapping after the dismount looked wrong)
  bout.stage.strain();
  bout.logText = `${on.name.toUpperCase()} ${how.toUpperCase()} TO THE ${name.toUpperCase()}!!`;
  showFloatingText(bout, bodyX(on), on.homeY - on.visibleHeight * 0.7, how.toUpperCase() + '!', '#ffd447');
  bout.emitSnapshot();
  bout.time.delayedCall(1300, () => {
    void releaseHold(bout).then(() => {
      recordFall(
        bout,
        by.team,
        on,
        `${by.name} made ${on.name} ${how === 'taps out' ? 'tap out' : 'pass out'} to the ${name}`,
        'tap',
        by
      );
      bout.emitSnapshot();
      bout.time.delayedCall(500, () => bout.finishTurn(by));
    });
  });
}

/** The holder's turn: he wrenches it. */
export function wrench(bout: SubmissionsBout): void {
  const { by, on, move, name } = bout.hold!;
  by.sta = Math.max(0, by.sta - HOLD_COST.wrench);
  const dmg = wrenchDamage(move.rules.power, on.maxHp, specialist(by));
  on.hp = Math.max(0, on.hp - dmg);
  on.sta = Math.max(0, on.sta - Math.round(dmg * WRENCH_STAMINA_SHARE));
  bout.stage.strain();
  sound.playSfx('sfx_hit');
  bout.cameras.main.shake(120, 0.006);
  showFloatingText(bout, bodyX(on), on.homeY - on.visibleHeight * 0.6, `-${dmg}`, '#ff6b6b');
  bout.logText = `${by.name} WRENCHES the ${name}! ${dmg} DMG!`;
  bout.emitSnapshot();
  bout.time.delayedCall(1100, () => (on.hp <= 0 ? submit(bout, 'passes out') : bout.advanceTurn()));
}

export function letGo(bout: SubmissionsBout): void {
  const { by, name } = bout.hold!;
  const released = releaseHold(bout, `${by.name} lets go of the ${name}.`);
  bout.emitSnapshot();
  void released.then(() => bout.time.delayedCall(700, () => bout.advanceTurn()));
}

export function switchHold(bout: SubmissionsBout, move: MoveSpec): void {
  const { by, on } = bout.hold!;
  by.sta = Math.max(0, by.sta - HOLD_COST.switch);
  void releaseHold(bout).then(() => bout.takeTurnWith(by, on, move, { free: true }));
}

/** The turn of the man in the hold. */
export function escape(bout: SubmissionsBout, how: Escape): void {
  const { by, on, name } = bout.hold!;
  if (how === 'tap') return submit(bout, 'taps out');
  on.sta = Math.max(
    0,
    on.sta - (how === 'ropes' ? HOLD_COST.ropes : how === 'reverse' ? HOLD_COST.reverse : HOLD_COST.breakFree)
  );
  bout.stage.strain();
  const strength = conditionOf(on);
  const odds =
    how === 'ropes'
      ? Math.max(ROPE_HOLD_BREAK_FLOOR, ropeBreakChance(bout.match, strength))
      : how === 'reverse'
        ? reverseChance(strength, on.sta + HOLD_COST.reverse, specialist(by))
        : breakFreeChance(strength, specialist(by));
  const made = Math.random() < odds;
  bout.logText = `${on.name} ${how === 'ropes' ? 'claws for the ropes' : how === 'reverse' ? 'tries to turn it round' : 'fights to break free'}...`;
  bout.emitSnapshot();
  bout.time.delayedCall(850, () => {
    if (!made) {
      bout.logText = `${by.name} HANGS ON to the ${name}!`;
      bout.emitSnapshot();
      bout.time.delayedCall(700, () => bout.advanceTurn());
      return;
    }
    if (how === 'ropes') breakAtTheRopes(bout, on);
    const message =
      how === 'break'
        ? `${on.name} BREAKS FREE of the ${name}!`
        : how === 'reverse'
          ? `${on.name} REVERSES the ${name}!`
          : undefined;
    const released = releaseHold(bout, message);
    bout.emitSnapshot();
    void released.then(() => {
      if (how === 'reverse') {
        on.stance = 'up';
        const counter = knownMoves(on).find((m) => m.group === 'hold');
        if (counter) return void bout.takeTurnWith(on, by, counter, { free: true });
        by.stance = 'down';
        by.stunned = 0;
      }
      bout.emitSnapshot();
      bout.time.delayedCall(800, () => bout.advanceTurn());
    });
  });
}

/** True when this turn belongs to a hold, so nothing else is on offer. */
export function rivalHoldTurn(bout: SubmissionsBout, rival: CombatUnit, resume: () => void): boolean {
  const hold = bout.hold;
  if (!hold) return false;
  if (rival === hold.on) {
    const strength = conditionOf(rival);
    const tapOdds = tapOutChance({ ...strength, down: false }, { specialist: specialist(hold.by) });
    escape(bout, escapeChoice(strength, rival.sta, { tapOdds, ropes: bout.hasRopes(), roll: Math.random() }));
  } else if (rival === hold.by) {
    if (rival.sta >= HOLD_COST.wrench) wrench(bout);
    else letGo(bout);
  } else if (rival.team === hold.by.team) {
    // whatever he is about to do, his partner has to let go for it
    void releaseHold(bout).then(resume);
  } else if (rival.team === hold.on.team) {
    const released = releaseHold(bout, `${rival.name} storms in and BREAKS UP the ${hold.name}!`);
    bout.emitSnapshot();
    void released.then(() => bout.time.delayedCall(800, () => bout.advanceTurn()));
  } else return false;
  return true;
}
