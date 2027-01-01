// One move from price to landing: hit or miss, damage, injury, and where it leaves both men.
import { payMove } from './movePayment';
import { matchFiles, matchStance, resultOf } from '../../data/moveFile/catalogue';
import { willKnockOutAtImpact } from '../three/fromFile/matchPlayback';
import { CRASH_DAMAGE, hitCap, rivalEdge, softenHit } from '../../systems/matchRules';
import { landChance, momentumGain } from '../../systems/moveRules';
import type { MoveSpec } from '../../data/moves';
import { getStyleEffectiveness } from '../../data/styles';
import { feltLabel, rawDamage, styleMultiplier } from '../../systems/damage';
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { slipChance } from '../../systems/food';
import { knockOff } from '../../systems/knockOff';
import { REF } from '../MoveStage';
import { impactAudio } from '../stage/impactCue';
import { damageImpact, impactOf, reducedImpactMotion } from '../../systems/impact';
import type { CombatUnit } from './types';
import {
  WALK_HOME_MS,
  TURN_AROUND,
  HIT,
  TAUNT_DAMAGE,
  HOT_CROWD_DAMAGE,
  GUARD_DAMAGE,
  HIT_STAMINA_SHARE,
  REVERSAL,
  BIG_HIT_POWER,
  REMEMBERED_MOVES,
  TALK_CHANCE,
  MOMENTUM_GAIN,
  HYPE,
  MAX_HYPE,
} from './tuning';
import { addCrowdHype, knockDown, recordFall, rollInjury } from './falls';
import { applyUnitFacing, leave, setIdleExpression } from './posing';
import { bodyX, gainMomentum, victimForMove } from './unitRules';
import { flashDamage, haunt, mouthOff, showFloatingText, spawnImpactBurst } from './effects';
import { foodOnFloor } from './boutRules';
import { raiseReaper, summonsReaper } from './reaper';
import { giveRopes } from './arena';
import { breakAtTheRopes, physicalRopeBreak, holdsOn, releaseHold } from './holdLock';
import { keepsAuthoredPin } from './authoredPin';
import { wait, walk } from './timing';
import type { ArenaBout } from './arena';
import type { BoutRulesBout } from './boutRules';
import type { EffectsBout } from './effects';
import type { FallsBout } from './falls';
import type { HoldLockBout } from './holdLock';
import type { ReaperBout } from './reaper';
import type { TimingBout } from './timing';
import type { BattleScene } from '../BattleScene';

/** How far apart, in body heights, two men can be and still start a move from where they stand. */
const CLOSE_ENOUGH = 1.6;

/** All this module may touch of the scene. */
export type StrikesBout = Pick<BattleScene, 'emitSnapshot' | 'exchange' | 'finishTurn' | 'recentMoves' | 'usedMoves'> &
  ArenaBout &
  BoutRulesBout &
  EffectsBout &
  FallsBout &
  HoldLockBout &
  ReaperBout &
  TimingBout;

export function hitDamage(
  bout: StrikesBout,
  attacker: CombatUnit,
  target: CombatUnit,
  move: MoveSpec,
  power: number,
  extra: boolean
): { dmg: number; label?: string; color: string } {
  const striking = move.group === 'strike' || move.group === 'ground' || move.group === 'weapon';
  let dmg = rawDamage(striking ? attacker.strike : attacker.grapple, power, target.def);
  if (attacker.tauntBuff) {
    dmg *= TAUNT_DAMAGE;
    attacker.tauntBuff = false;
  }
  if (attacker.team === 'player' && bout.crowdHype >= MAX_HYPE) dmg *= HOT_CROWD_DAMAGE;
  if (target.guarding) dmg *= GUARD_DAMAGE;

  const eff = getStyleEffectiveness(attacker.styles, target.styles);
  const rival = attacker.team === 'rival';
  const level = gameState.getAverageLevel();
  const mult = styleMultiplier(eff.multiplier, { rival, plainStrike: striking && !extra, level });
  const label = feltLabel(eff.label, eff.multiplier, mult);
  const wins = gameState.data.wins;
  if (rival) dmg *= rivalEdge(wins).damage;
  if (mult === 0) return { dmg: 0, label, color: eff.color };
  let final = Math.max(
    HIT.finalFloor,
    softenHit(
      Math.round(dmg * mult * (HIT.variance.low + Math.random() * HIT.variance.spread)),
      target.maxHp,
      hitCap(power)
    )
  );
  if (attacker.team === 'rival' && (bout.totalTurns === 0 || (wins < HIT.easyStart.winsUnder && bout.exchange === 1))) {
    final = Math.min(final, Math.max(HIT.easyStart.floor, Math.round(target.maxHp * HIT.easyStart.hpShare)));
  }
  return { dmg: final, label, color: eff.color };
}

/** Pays for a move, plays it, and leaves both men where it leaves them. True when it landed. */
/** Men left standing far apart: he walks up to him before the move, rather than sliding into it. */
export async function closeIn(bout: StrikesBout, attacker: CombatUnit, target: CombatUnit): Promise<void> {
  const a = attacker.sprite;
  const t = target.sprite;
  if (!a || !t || attacker.stance !== 'up' || (attacker.spatialContinuity && target.spatialContinuity)) return;
  const reach = target.visibleHeight * CLOSE_ENOUGH;
  if (Math.abs(t.x - a.x) <= reach && Math.abs(t.y - a.y) <= reach / 2) return;
  const x = t.x + (a.x < t.x ? -1 : 1) * target.visibleHeight * 0.9;
  await walk(bout, attacker, x, target.homeY, WALK_HOME_MS);
  applyUnitFacing(attacker);
  attacker.homeX = x;
  attacker.homeY = target.homeY;
}

export type MoveAttempt = boolean | 'no-room';

export async function performMove(
  bout: StrikesBout,
  attacker: CombatUnit,
  target: CombatUnit,
  move: MoveSpec,
  opts: { name?: string; power?: number; weapon?: string; free?: boolean; special?: boolean } = {}
): Promise<MoveAttempt> {
  const file = matchFiles.get(move.id);
  if (file?.status === 'draft') return false;
  const name = opts.name ?? move.name;
  const power = opts.power ?? move.rules.power;
  const recent = bout.recentMoves.get(attacker.uid) ?? [];
  const repeats = recent.filter((id) => id === move.id).length;
  // a supermarket floor covered in food takes a man's feet out from under him
  const slips =
    bout.match.areaMatchType === 'supermarket_brawl' &&
    attacker.stance === 'up' &&
    Math.random() < slipChance(foodOnFloor(bout));
  const lands = !slips && Math.random() < landChance(move, attacker, victimForMove(move, attacker, target), repeats);
  const grappling = ['grapple', 'behind', 'hold', 'toprope'].includes(move.group);
  const beaten = move.group === 'hold' && !bout.match.isGauntlet && target.down;
  const fitRing = !opts.special && !opts.weapon && !opts.name && opts.power === undefined;
  if (
    file &&
    fitRing &&
    bout.stage.ring.interiorAt &&
    !(await bout.stage.prepare({
      attacker,
      target,
      move,
      outcome: lands ? 'land' : grappling ? 'block' : 'dodge',
      defenderKnockout: lands && beaten,
      fitRing,
    }))
  ) {
    bout.logText = `Not enough room between the ropes for ${name}.`;
    bout.emitSnapshot();
    return 'no-room';
  }
  const rollback = payMove(attacker, move.rules, opts.free);
  const noRoom = (): 'no-room' => {
    rollback();
    bout.recentMoves.set(attacker.uid, recent);
    bout.logText = `Not enough room between the ropes for ${name}.`;
    bout.emitSnapshot();
    return 'no-room';
  };
  bout.recentMoves.set(attacker.uid, [...recent, move.id].slice(-REMEMBERED_MOVES));
  const wasTop = attacker.stance === 'top';
  const foeWasTop = target.stance === 'top';
  bout.logText = `${attacker.name}: ${name.toUpperCase()}!`;
  bout.emitSnapshot();
  await closeIn(bout, attacker, target);

  if (!lands) {
    if (!(await missMove(bout, attacker, target, move, name, repeats > 0, opts.weapon, fitRing))) return noRoom();
    if (slips) {
      bout.logText = `${attacker.name} SLIPS on the food and blows the ${name}!`;
      bout.emitSnapshot();
    }
    if (!file && wasTop && attacker.stance === 'top') attacker.stance = 'up';
    return false;
  }

  const { dmg, label, color } = hitDamage(bout, attacker, target, move, power, Boolean(opts.special || opts.weapon));
  const locks = holdsOn(bout, target, move);
  const holdPin = keepsAuthoredPin(move.id, bout.match.isGauntlet, file && resultOf(file, 'land')?.heldPose);

  // anything that lands on either of them tears the old hold loose
  if (bout.hold && (locks || [bout.hold.by, bout.hold.on].some((u) => u === target || u === attacker)))
    await releaseHold(bout);
  if (move.group === 'hold')
    void bout.stage.refereeTo(
      target.homeX +
        (target.homeX > (bout.ringBox.left + bout.ringBox.right) / 2 ? -1 : 1) * target.visibleHeight * 1.15,
      target.homeY - target.visibleHeight * 0.12,
      REF.CROUCH,
      320,
      target.homeX <= (bout.ringBox.left + bout.ringBox.right) / 2
    );
  let paid = false;
  const pay = (x: number, y: number) => {
    if (paid) return;
    paid = true;
    // a hold never finishes him on the way in: he gets his turn to do something about it
    target.hp = Math.max(locks ? 1 : 0, target.hp - dmg);
    target.sta = Math.max(0, target.sta - Math.round(dmg * HIT_STAMINA_SHARE));
    showFloatingText(bout, x, y - 20, dmg === 0 ? 'NO EFFECT' : `-${dmg}`, dmg === 0 ? '#cbd5e8' : '#ff6b6b');
    if (label) showFloatingText(bout, x, y - 44, label, color);
    bout.logText =
      dmg === 0
        ? `${target.name} shrugs off the ${name}!`
        : `${attacker.name} hits the ${name.toUpperCase()}! ${dmg} DMG!`;
    bout.emitSnapshot();
  };
  const reap = summonsReaper(attacker, name, power) ? raiseReaper(bout, attacker, target) : undefined;
  const reduceImpactMotion = reducedImpactMotion();
  const played = await bout.stage.play({
    attacker,
    target,
    move,
    outcome: 'land',
    fitRing,
    weapon: opts.weapon,
    keep: locks || holdPin,
    power,
    impactDamage: dmg,
    reduceImpactMotion,
    defenderKnockout: beaten || willKnockOutAtImpact(bout.match, target.hp, dmg, locks),
    onImpact: (kind, _first, x, y, cue) => {
      const hit = file ? damageImpact(kind, dmg, reduceImpactMotion) : impactOf(kind, power);
      const audio = impactAudio(cue, kind === 'slam' ? 'sfx_slam' : 'sfx_hit');
      sound.playSfx(audio.key, audio.options);
      if (hit.shake > 0) bout.cameras.main.shake(hit.shakeMs, hit.shake);
      const spooky = attacker.styles.includes('Supernatural');
      if (hit.sparks > 0) spawnImpactBurst(bout, x, y, spooky ? 0xa78bfa : 0xffd447, hit.sparks);
      if (spooky) haunt(bout, attacker, x, y);
      reap?.();
      if (target.sprite) flashDamage(bout, target.sprite);
      pay(x, y);
    },
    onRope: (x) => giveRopes(bout, x),
  });
  if (played === false) return noRoom();
  reap?.();
  pay(bodyX(target), target.homeY - target.visibleHeight / 2);

  const hit = file && resultOf(file, 'land');
  attacker.stance = hit ? matchStance(hit.attackerEnds) : 'up';
  if (attacker.stance === 'down') attacker.lieX = bodyX(attacker);
  gainMomentum(attacker, momentumGain(move));
  if (attacker.team === 'player') addCrowdHype(bout, Math.round(HYPE.move.base + power * HYPE.move.perPower));
  if (locks) {
    target.stance = 'down';
    target.lieX = target.sprite?.x ?? target.homeX;
    bout.hold = { by: attacker, on: target, move, name };
    target.held = true;
  } else leave(target, move);
  const shovedOff = knockOff(move, target, foeWasTop);
  rollInjury(bout, target, dmg);
  bout.usedMoves.add(name);
  const big = power >= BIG_HIT_POWER;
  if (big) bout.ringside.shout(attacker.team);
  const ropes = move.group === 'hold' && physicalRopeBreak(bout, attacker, target, move.id);
  const mouthy =
    beaten || ropes
      ? undefined
      : mouthOff(bout, attacker, big ? 'bighit' : 'hit', big ? TALK_CHANCE.bighit : TALK_CHANCE.hit);
  if (ropes) {
    breakAtTheRopes(bout, target, true);
    bout.emitSnapshot();
    if (locks) await releaseHold(bout, undefined, false, false);
    await wait(bout, 380);
  } else if (beaten) {
    // already out cold when it went on
    recordFall(
      bout,
      attacker.team,
      target,
      `${attacker.name} made ${target.name} pass out to the ${name}`,
      'passout',
      attacker
    );
    bout.logText = `${target.name.toUpperCase()} PASSES OUT TO THE ${name.toUpperCase()}!!`;
  } else if (locks) {
    bout.logText = `${name.toUpperCase()} IS LOCKED IN! ${target.name} has to do something!`;
  } else if (target.hp <= 0) knockDown(bout, target);
  else if (shovedOff) bout.logText = `${target.name} is knocked off the top! ${dmg} DMG, and a turn lost.`;
  bout.emitSnapshot();
  await mouthy;
  return true;
}

/** Throws and holds get blocked; anything swung or jumped gets dodged, and a missed dive hurts. */
export async function missMove(
  bout: StrikesBout,
  attacker: CombatUnit,
  target: CombatUnit,
  move: MoveSpec,
  name: string,
  predictable: boolean,
  weapon?: string,
  fitRing = true
): Promise<boolean> {
  const grabbing =
    move.group === 'grapple' || move.group === 'behind' || move.group === 'hold' || move.group === 'toprope';
  const file = matchFiles.get(move.id);
  const crash = move.group === 'running' || move.group === 'diving' ? CRASH_DAMAGE[move.group] : 0;
  const played = await bout.stage.play({
    attacker,
    target,
    move,
    outcome: grabbing ? 'block' : 'dodge',
    fitRing,
    weapon,
    onImpact: () => undefined,
    onWhiff: (cue) => {
      const audio = impactAudio(cue, crash ? 'sfx_slam' : grabbing ? 'sfx_hit' : 'sfx_timing_miss');
      sound.playSfx(audio.key, audio.options);
      showFloatingText(
        bout,
        bodyX(target),
        target.homeY - target.visibleHeight,
        grabbing ? 'REVERSED!' : 'MISSED!',
        '#38d9ff'
      );
    },
  });
  if (played === false) return false;
  attacker.stance = 'up';
  gainMomentum(target, MOMENTUM_GAIN.dodge);
  const why = predictable
    ? `${target.name} knew it was coming!`
    : `${target.name} ${grabbing ? 'fights out' : 'gets out of the way'}!`;
  let dmg = 0;
  if (crash) {
    dmg = Math.round(attacker.maxHp * crash);
    attacker.stance = 'down';
    attacker.stunned = 0;
    attacker.lieX = bodyX(attacker);
    if (!file) attacker.lieFace = 'down';
  } else if (grabbing) {
    dmg = Math.max(REVERSAL.floor, Math.round(attacker.maxHp * REVERSAL.hpShare));
  } else if (
    move.group === 'strike' &&
    move.rules.power >= TURN_AROUND.minPower &&
    Math.random() < TURN_AROUND.chance
  ) {
    attacker.stance = 'back';
    attacker.stunned = 0;
  }
  const end = file && resultOf(file, grabbing ? 'block' : 'dodge');
  if (end) {
    attacker.stance = matchStance(end.attackerEnds);
    target.stance = matchStance(end.defenderEnds);
    if (attacker.stance === 'down') attacker.lieX = bodyX(attacker);
    if (target.stance === 'down') target.lieX = bodyX(target);
  }
  attacker.hp = Math.max(0, attacker.hp - dmg);
  if (dmg > 0)
    showFloatingText(bout, bodyX(attacker), attacker.homeY - attacker.visibleHeight * 0.6, `-${dmg}`, '#ff8a47');
  bout.logText = `${why} The ${name} ${crash ? 'hits nothing but mat!' : 'fails!'}`;
  if (attacker.hp <= 0) knockDown(bout, attacker);
  bout.emitSnapshot();
  await mouthOff(bout, target, grabbing ? 'reversal' : 'dodge', TALK_CHANCE.dodge);
  return true;
}

/** Team moves and double teams: both men have already hit him, this settles it. */
export function landTogether(
  bout: StrikesBout,
  attacker: CombatUnit,
  target: CombatUnit,
  _name: string,
  dmg: number,
  crowd: number
): void {
  target.hp = Math.max(0, target.hp - dmg);
  target.sta = Math.max(0, target.sta - Math.round(dmg * HIT_STAMINA_SHARE));
  showFloatingText(bout, bodyX(target), target.homeY - target.visibleHeight * 0.7, `-${dmg}`, '#ff6b6b');
  addCrowdHype(bout, crowd);
  target.stance = 'down';
  target.stunned = 0;
  target.climbing = false;
  target.lieX = target.homeX;
  target.lieFace = 'up';
  rollInjury(bout, target, dmg);
  if (target.hp <= 0) knockDown(bout, target);
  setIdleExpression(target);
  bout.emitSnapshot();
  bout.finishTurn(attacker);
}
