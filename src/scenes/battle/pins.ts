// The cover and the count.
import { canSpendStamina, debitStaminaUpTo } from './turnStamina';
import { showActionNotice } from './actionFeedback';
import { dragPlan, runGroundedDrag } from './groundedDrag';
import { struggleChance, pinChance, RIVAL_CAUGHT_CHANCE, ropeBreakChance } from '../../systems/matchRules';
import { banter } from '../../data/banter';
import { sound } from '../../systems/audio';
import { POSE } from '../../systems/paperDoll';
import { gameState } from '../../systems/gameState';
import { applyPinSave } from '../../systems/relationships';
import { REF } from '../MoveStage';
import type { CombatUnit } from './types';
import {
  PIN_STAMINA,
  KICKOUT_STAMINA,
  PIN_SAVE,
  TIRED_SHARE,
  FRESH_HP_SHARE,
  MOMENTUM_GAIN,
  HYPE,
  TALK_CHANCE,
} from './tuning';
import { addCrowdHype, getBackUp, recordFall } from './falls';
import { breakAtTheRopes, physicalRopeBreak } from './holdLock';
import { conditionOf, gainMomentum } from './unitRules';
import { disqualify, refCatches } from './cheating';
import { mouthOff, say, showFloatingText } from './effects';
import { restingSpot } from './posing';
import { faceReleasedPair, stepOffCover } from './pinRelease';
import { pinPlacement } from './pinPlacement';
import { showNativePin } from './pinCover';
import { authoredPinPlacement } from './authoredPin';
import { tween, wait } from './timing';
import type { CheatingBout } from './cheating';
import type { EffectsBout } from './effects';
import type { FallsBout } from './falls';
import type { HoldLockBout } from './holdLock';
import type { PosingBout } from './posing';
import type { TimingBout } from './timing';
import type { BattleScene } from '../BattleScene';

// Keep each official hand raise and count legible, even at the first-count kickout.
const COUNT_WINDUP_MS = 520;
const FINAL_COUNT_WINDUP_MS = 650;
const COUNT_VISIBLE_MS = 430;
const KICKOUT_VISIBLE_MS = 650;

/** All this module may touch of the scene. */
export type PinsBout = Pick<BattleScene, 'events' | 'nearFalls' | 'pinSavedIds' | 'totalOffensiveMoves'> &
  CheatingBout &
  EffectsBout &
  FallsBout &
  HoldLockBout &
  PosingBout &
  TimingBout;

export async function executePin(
  bout: PinsBout,
  attacker: CombatUnit,
  target: CombatUnit,
  how: { feetOnRopes?: boolean; rolledUp?: boolean } = {}
): Promise<void> {
  const mine = attacker.team === 'player';
  const price = how.rolledUp ? 0 : PIN_STAMINA;
  if (attacker.turnStamina && !canSpendStamina(attacker, price)) {
    bout.logText = 'Not enough stamina left this turn for a pin.';
    if (!mine) return bout.finishTurn(attacker);
    bout.totalOffensiveMoves = Math.max(0, bout.totalOffensiveMoves - 1);
    showActionNotice(bout, bout.logText);
    bout.phase = 'player_menu';
    bout.emitSnapshot();
    return;
  }
  const refund = debitStaminaUpTo(attacker, price);
  const helpers = (mine ? bout.rivals : bout.players).filter(
    (u) => !u.ko && u.stance === 'up' && !u.climbing && u.activeSlot >= 0 && u.uid !== target.uid
  );
  const fresh = helpers.length > 0 ? helpers.reduce((s, u) => s + u.sta / u.maxSta, 0) / helpers.length : 0;
  const saveChance = mine
    ? fresh > PIN_SAVE.mine.over
      ? fresh * PIN_SAVE.mine.perShare
      : 0
    : fresh > PIN_SAVE.theirs.over
      ? Math.min(PIN_SAVE.theirs.max, PIN_SAVE.theirs.base + fresh * PIN_SAVE.theirs.perShare)
      : 0;
  const everyoneTired = [...bout.players, ...bout.rivals]
    .filter((u) => !u.ko && u.activeSlot >= 0)
    .every((u) => u.sta / u.maxSta <= TIRED_SHARE);
  const caught =
    Boolean(how.feetOnRopes) &&
    (mine ? refCatches(bout) : bout.blind !== 'rival' && Math.random() < RIVAL_CAUGHT_CHANCE);
  const cond = conditionOf(target);
  const saved = Math.random() < saveChance;
  const ropes = !saved && !how.feetOnRopes && Math.random() < ropeBreakChance(bout.match, cond);
  let three = !saved && !ropes && Math.random() < pinChance(cond, { ...how, everyoneTired });
  // Your man under the cover: any key or tap is him fighting to get a shoulder up
  const struggle = mine ? undefined : listenForStruggle(bout);

  bout.logText = `${attacker.name} covers ${target.name}${how.feetOnRopes ? ' with his FEET ON THE ROPES' : ''}!`;
  bout.emitSnapshot();
  const h = target.visibleHeight;
  const dir =
    attacker.spatialContinuity && target.spatialContinuity && attacker.sprite && target.sprite
      ? attacker.sprite.x < target.sprite.x
        ? 1
        : -1
      : mine
        ? 1
        : -1;
  const wantsNative = Boolean(
    !how.rolledUp && !how.feetOnRopes && attacker.spatialContinuity && target.spatialContinuity
  );
  const native = wantsNative && (await showNativePin(bout.stage, attacker, target));
  if (wantsNative && !native) {
    struggle?.stop();
    refund();
    bout.stage.focus(null);
    bout.stage.refereeHome();
    bout.logText = 'Not enough room for a safe cover. No stamina spent.';
    if (mine) {
      bout.totalOffensiveMoves = Math.max(0, bout.totalOffensiveMoves - 1);
      showActionNotice(bout, bout.logText + (dragPlan(bout, attacker, target) ? ' Try Drag away from ropes.' : ''));
      bout.phase = 'player_menu';
      bout.emitSnapshot();
    } else if (!(await runGroundedDrag(bout, attacker, target))) bout.finishTurn(attacker);
    return;
  }
  if (
    !how.feetOnRopes &&
    (native || how.rolledUp) &&
    physicalRopeBreak(bout, attacker, target, how.rolledUp ? 'roll_up' : 'internal_cross_body_pin')
  ) {
    struggle?.stop();
    breakAtTheRopes(bout, target, true);
    bout.emitSnapshot();
    await bout.stage.unlock();
    target.lieX = target.sprite?.x ?? target.lieX;
    await wait(bout, 380);
    bout.stage.focus(null);
    bout.stage.refereeHome();
    bout.finishTurn(attacker);
    return;
  }
  const authored = authoredPinPlacement(bout.stage, attacker, target, Boolean(how.rolledUp) || native);
  const at = authored ?? restingSpot(bout, { ...target, stance: 'down' });
  if (!authored)
    target.sprite
      ?.setAngle(0)
      .setFrame(target.lieFace === 'down' && !how.rolledUp ? POSE.FACE_DOWN : POSE.FLAT)
      .setPosition(at.x, at.y)
      .setDepth(1200);
  target.lieX = at.x;
  const { coverX, coverY, refX, refY, refSide } = pinPlacement(at, dir, attacker.visibleHeight, h, bout.ringBox);
  // The downed wrestler's lying frame and a larger attacker can reach past the normal mat bounds.
  // Frame their full sprite widths, plus the referee, without moving the wrestlers.
  const coverHalf = (attacker.sprite?.displayWidth ?? attacker.visibleHeight * 1.4) / 2;
  const targetHalf = (target.sprite?.displayWidth ?? h * 1.4) / 2;
  const refHalf = Math.max(h, attacker.visibleHeight) * 0.65;
  const focusCover = (approaching: boolean) => {
    const heldBounds = native ? bout.stage.heldNativeBounds() : undefined;
    const positions = [
      ...(heldBounds
        ? [
            [heldBounds[0], 0],
            [heldBounds[1], 0],
          ]
        : [
            [authored?.attackerX ?? coverX, coverHalf],
            [at.x, targetHalf],
          ]),
      [refX, refHalf],
      ...(approaching
        ? [
            [attacker.sprite?.x ?? coverX, coverHalf],
            [bout.stage.refereeX, refHalf],
          ]
        : []),
    ];
    bout.stage.focus({
      x: at.x,
      y: at.y - h * 0.3,
      spread: h * 1.3,
      fitX: [Math.min(...positions.map(([x, half]) => x - half)), Math.max(...positions.map(([x, half]) => x + half))],
    });
  };
  focusCover(true);
  const cover = authored
    ? wait(bout, 220)
    : attacker.sprite
      ? tween(bout, {
          targets: attacker.sprite,
          x: coverX,
          y: coverY,
          duration: 220,
          ease: 'Quad.easeOut',
        })
      : wait(bout, 220);
  if (!authored) {
    attacker.sprite?.setAngle(0).setDepth(1204).setFrame(POSE.COVER);
    target.lieFace = 'up';
    target.sprite?.setFrame(POSE.FLAT);
  }
  await Promise.all([cover, bout.stage.refereeTo(refX, refY, REF.CROUCH, 380, refSide > 0)]);

  focusCover(false);

  // A fresh man gets out at one. Everybody else makes the crowd wait for it.
  let stopsAt = three ? 3 : cond.hpRatio > FRESH_HP_SHARE && !saved ? 1 : 2;
  if (struggle) showFloatingText(bout, at.x, at.y - h * 0.9, 'STRUGGLE! PRESS ANYTHING!', '#38d9ff');
  for (let n = 1; n <= stopsAt; n++) {
    if (n === 3 && struggle?.tried() && Math.random() < struggleChance(target.sta / target.maxSta)) {
      three = false;
      stopsAt = 2;
      break;
    }
    const windup = n === 3 ? FINAL_COUNT_WINDUP_MS : COUNT_WINDUP_MS;
    bout.stage.refereeCountSwing(windup, n === 1);
    await wait(bout, windup);
    bout.stage.refereeShows(REF.SLAP);
    sound.playSfx('sfx_hit', { volume: 0.7 });
    showFloatingText(bout, at.x, at.y - h * 0.6, n === 3 ? '3!!' : `${n}!`, '#ffd447');
    bout.logText = ['ONE!', 'ONE! TWO!', 'ONE! TWO! THREE!!'][n - 1];
    bout.emitSnapshot();
    await wait(bout, COUNT_VISIBLE_MS);
  }
  struggle?.stop();
  // Release the authored fold exactly once, before the existing win or escape resolution.
  if (authored) {
    if (native && !three && !saved && !ropes) {
      bout.logText = `${target.name} KICKS OUT AT ${stopsAt}!`;
      showFloatingText(bout, at.x, at.y - h * 0.6, 'KICKOUT!', '#38d9ff');
      bout.emitSnapshot();
    }
    await bout.stage.unlock();
    target.lieX = target.sprite?.x ?? at.x;
  }

  if (caught) return disqualify(bout, attacker);
  if (how.feetOnRopes && mine) {
    bout.cheatedInMatch = true;
    gameState.recordCheatSuccess();
  }
  if (three) {
    recordFall(
      bout,
      attacker.team,
      target,
      `${attacker.name} pinned ${target.name}${how.feetOnRopes ? ' with his feet on the ropes' : ''}`,
      'pin',
      attacker
    );
    bout.logText = `${attacker.name.toUpperCase()} PINS ${target.name.toUpperCase()}!!`;
    if (mine) addCrowdHype(bout, HYPE.pinSave);
    bout.emitSnapshot();
    bout.finishTurn(attacker);
    return;
  }

  bout.stage.refereeShows(REF.STAND);
  const ordinaryCover = !authored && !how.rolledUp;
  const kickout = !saved && !ropes;
  if (ordinaryCover && kickout) {
    // Give the visible escape a beat before walking away; do not snap the receiver upright.
    bout.logText = `${target.name} KICKS OUT AT ${stopsAt}!`;
    showFloatingText(bout, at.x, at.y - h * 0.6, 'KICKOUT!', '#38d9ff');
    bout.emitSnapshot();
  }
  if (!native) attacker.sprite?.setFrame(POSE.WALK_1);
  if (ordinaryCover) await stepOffCover(bout, attacker, target);
  if (ordinaryCover && kickout && attacker.spatialContinuity && target.spatialContinuity) {
    faceReleasedPair(attacker, target);
    target.sprite?.setFrame(POSE.SIT);
    bout.emitSnapshot();
    await wait(bout, KICKOUT_VISIBLE_MS);
  }
  if (saved) {
    const helper = helpers[0];
    applyPinSave(gameState.data, helper, target);
    if (!mine) bout.pinSavedIds.add(target.templateId);
    if (helper.sprite) {
      helper.sprite.setFrame(POSE.WALK_2).setDepth(1206);
      await tween(bout, {
        targets: helper.sprite,
        x: at.x + dir * h * 0.4,
        y: at.y,
        duration: 220,
        ease: 'Quad.easeIn',
      });
    }
    sound.playSfx('sfx_hit');
    bout.cameras.main.shake(150, 0.01);
    showFloatingText(bout, at.x, at.y - h * 0.6, 'PIN SAVE!', mine ? '#ff4757' : '#2ed573');
    bout.logText = `${helper.name} breaks up the pin on ${target.name}!`;
  } else if (ropes) {
    breakAtTheRopes(bout, target);
  } else {
    if (native) faceReleasedPair(attacker, target);
    if (target.down) getBackUp(bout, target);
    else {
      target.stunned = 1; // the kickout wakes him: he will not miss his next turn
      if (ordinaryCover) target.sprite?.setFrame(POSE.FLAT);
    }
    target.sta = Math.min(target.maxSta, target.sta + KICKOUT_STAMINA);
    gainMomentum(target, MOMENTUM_GAIN.kickout);
    sound.playSfx('sfx_crowd_pop', { volume: 0.65 });
    if (mine) addCrowdHype(bout, HYPE.nearFall);
    if (!ordinaryCover && !native) showFloatingText(bout, at.x, at.y - h * 0.6, 'KICKOUT!', '#38d9ff');
    bout.logText = `${target.name} KICKS OUT AT ${stopsAt}!`;
  }
  if (stopsAt === 2) bout.nearFalls += 1;
  bout.emitSnapshot();
  await wait(bout, 380);
  if (saved) await say(bout, helpers[0], banter('save'), 800);
  else if (!ropes) await mouthOff(bout, target, 'kickout', TALK_CHANCE.kickout);
  bout.finishTurn(attacker);
}

export function listenForStruggle(bout: PinsBout): { tried: () => boolean; stop: () => void } {
  let tried = false;
  const note = () => void (tried = true);
  const events = ['keydown', 'pointerdown'] as const;
  events.forEach((e) => window.addEventListener(e, note));
  const stop = () => events.forEach((e) => window.removeEventListener(e, note));
  bout.events.once('shutdown', stop);
  return { tried: () => tried, stop };
}
