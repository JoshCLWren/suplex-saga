// Turns taken inside a locked hold: wrench it, tap, fight out, or break it up.
import { debitStaminaUpTo, canSpendStamina } from './turnStamina';
import {
  breakFreeChance,
  escapeChoice,
  HOLD_COST,
  holdSwitchReason,
  reverseChance,
  wrenchDamage,
  type Escape,
} from '../../systems/holds';
import { ropeBreakChance, tapOutChance } from '../../systems/matchRules';
import type { MoveSpec } from '../../data/moves';
import { matchFiles, resultOf } from '../../data/moveFile/catalogue';
import { stance, turn } from '../../data/moveFile/vec';
import { SETTLE_MS, settleFrame } from '../stage/settle';
import { applyUnitFacing, setIdleExpression } from './posing';
import { wait } from './timing';
import { sound } from '../../systems/audio';
import { REF } from '../../data/refereeAsset';
import type { CombatUnit } from './types';
import { bodyX, conditionOf, knownMoves, specialist } from './unitRules';
import { breakAtTheRopes, physicalRopeBreak, releaseHold } from './holdLock';
import { recordFall } from './falls';
import { showFloatingText } from './effects';
import type { EffectsBout } from './effects';
import type { FallsBout } from './falls';
import type { HoldLockBout } from './holdLock';
import type { BattleScene } from '../BattleScene';
import { WRENCH_STAMINA_SHARE, ROPE_HOLD_BREAK_FLOOR } from './tuning';

/** All this module may touch of the scene. */
export type SubmissionsBout = Pick<
  BattleScene,
  'advanceTurn' | 'emitSnapshot' | 'finishTurn' | 'takeTurnWith' | 'phase'
> &
  EffectsBout &
  FallsBout &
  HoldLockBout;

/** A forced break never counts as a submission, even when the receiver
 * is unconscious. Release the native tail without moving the world anchor. */
function breakPhysicalHold(bout: SubmissionsBout): boolean {
  const hold = bout.hold;
  if (!hold || !physicalRopeBreak(bout, hold.by, hold.on, hold.move.id)) return false;
  breakAtTheRopes(bout, hold.on, true);
  bout.emitSnapshot();
  void releaseHold(bout, undefined, false, false).then(() => bout.finishTurn(hold.by));
  return true;
}

/** He cannot take any more, or says so. */
export function submit(bout: SubmissionsBout, how: 'taps out' | 'passes out'): void {
  if (breakPhysicalHold(bout)) return;
  const { by, on, name } = bout.hold!;
  // No conscious gesture once health is gone or the wrestler is already out cold.
  if (on.hp <= 0 || on.outCold) how = 'passes out';
  const passedOut = how === 'passes out';
  if (passedOut) {
    on.outCold = true;
    bout.stage.refereeShows(REF.WAVE);
  } else bout.stage.strain();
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
        passedOut ? 'passout' : 'tap',
        by
      );
      bout.emitSnapshot();
      bout.time.delayedCall(500, () => bout.finishTurn(by));
    });
  });
}

/** The holder's turn: he wrenches it. */
export function wrench(bout: SubmissionsBout): void {
  if (breakPhysicalHold(bout)) return;
  const { by, on, move, name } = bout.hold!;
  debitStaminaUpTo(by, HOLD_COST.wrench);
  const dmg = wrenchDamage(move.rules.power, on.maxHp, specialist(by));
  on.hp = Math.max(0, on.hp - dmg);
  on.sta = Math.max(0, on.sta - Math.round(dmg * WRENCH_STAMINA_SHARE));
  if (on.hp > 0) bout.stage.strain();
  sound.playSfx('sfx_hit');
  bout.cameras.main.shake(120, 0.006);
  showFloatingText(bout, bodyX(on), on.homeY - on.visibleHeight * 0.6, `-${dmg}`, '#ff6b6b');
  bout.logText = `${by.name} WRENCHES the ${name}! ${dmg} DMG!`;
  bout.emitSnapshot();
  if (on.hp <= 0) return submit(bout, 'passes out');
  bout.time.delayedCall(1100, () => bout.advanceTurn());
}

export function letGo(bout: SubmissionsBout): void {
  const { by, name } = bout.hold!;
  const released = releaseHold(bout, `${by.name} lets go of the ${name}.`);
  bout.emitSnapshot();
  void released.then(() => bout.time.delayedCall(700, () => bout.advanceTurn()));
}

export function switchHold(bout: SubmissionsBout, move: MoveSpec): void {
  const hold = bout.hold;
  if (!hold) return;
  const { by, on } = hold;
  // Validate before payment and unlock, even if a stale/direct action bypasses the current menu.
  const reason =
    matchFiles.get(move.id)?.status === 'draft'
      ? 'Not ready for matches'
      : (holdSwitchReason(hold.move, move, by.sta) ??
        (!canSpendStamina(by, HOLD_COST.switch) ? 'Needs stamina remaining this turn' : null));
  if (reason) {
    bout.logText = reason;
    if (by.team === 'player') bout.phase = 'player_menu';
    bout.emitSnapshot();
    return;
  }
  debitStaminaUpTo(by, HOLD_COST.switch);
  void releaseHold(bout).then(() => bout.takeTurnWith(by, on, move, { free: true }));
}

/** A successful reversal must visibly establish the next hold's legal start.
 * The release has already drawn the old authored tail at its original positions;
 * use the same model-derived rise/fall frames as ordinary clip settling. */
async function reverseAfterRelease(bout: SubmissionsBout, on: CombatUnit, by: CombatUnit): Promise<void> {
  const active = () => bout.phase === 'animating' && !on.ko && !by.ko;
  if (!active()) return;
  const options = knownMoves(on).filter((m) => m.group === 'hold');
  const counter = options.find((m) => m.rules.foe.includes('up')) ?? options.find((m) => m.rules.foe.includes('down'));
  const visible = () => Boolean(on.sprite?.active && on.sprite.visible && by.sprite?.active && by.sprite.visible);
  const drops = !visible() || !counter || !counter.rules.foe.includes('up');
  const file = counter && matchFiles.get(counter.id);
  const first = file && resultOf(file, 'land')?.poses[0]?.defender;
  const faceDown = first ? turn(stance(first.facing, first.pitch, first.roll), [1, 0, 0])[1] < -0.5 : false;
  if (visible()) {
    on.sprite?.setAngle(0).setFrame(settleFrame('rise', 0, false));
    if (drops) by.sprite?.setAngle(0).setFrame(settleFrame('fall', 0, faceDown));
    await wait(bout, SETTLE_MS / 2);
    if (!active()) return;
  }
  on.stance = 'up';
  on.stunned = 0;
  applyUnitFacing(on);
  if (drops) {
    by.stance = 'down';
    by.stunned = 0;
    by.lieFace = faceDown ? 'down' : 'up';
    by.lieX = bodyX(by);
  }
  if (visible()) {
    on.sprite?.setFrame(settleFrame('rise', 1, false));
    if (drops) by.sprite?.setFrame(settleFrame('fall', 1, faceDown));
    await wait(bout, SETTLE_MS / 2);
    if (!active()) return;
  }
  setIdleExpression(on);
  setIdleExpression(by);
  bout.emitSnapshot();
  // Without both live actors, retain the original reverse-and-release fallback, never a hidden attack.
  if (visible() && counter && counter.rules.foe.includes(by.stance))
    return void bout.takeTurnWith(on, by, counter, { free: true });
  bout.time.delayedCall(800, () => {
    if (active()) bout.advanceTurn();
  });
}

/** The turn of the man in the hold. */
export function escape(bout: SubmissionsBout, how: Escape): void {
  const { by, on, name } = bout.hold!;
  if (on.hp <= 0 || on.outCold) return submit(bout, 'passes out');
  if (how === 'tap') return submit(bout, 'taps out');
  debitStaminaUpTo(on, how === 'ropes' ? HOLD_COST.ropes : how === 'reverse' ? HOLD_COST.reverse : HOLD_COST.breakFree);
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
    const released = releaseHold(bout, message, false, how !== 'reverse');
    bout.emitSnapshot();
    void released.then(() => {
      if (how === 'reverse') return reverseAfterRelease(bout, on, by);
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
    escape(
      bout,
      escapeChoice(strength, rival.sta, {
        tapOdds,
        ropes: bout.hasRopes(),
        roll: Math.random(),
      })
    );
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
