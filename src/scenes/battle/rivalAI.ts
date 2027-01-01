// How the other side chooses its turn. It pays the same prices as the player.
import { canSpendStamina, spentTurnStamina, availableStamina, debitStamina } from './turnStamina';
import { apronDive, rivalDives } from './apronDive';
import { apronShoulder, rivalShoulders } from './apronShoulder';
import { isBrawl, rivalCheatChance } from '../../systems/matchRules';
import { countLimit } from '../../systems/ringside';
import { landChance, postAction, CLIMB_POST_STAMINA } from '../../systems/moveRules';
import { getMove, type MoveSpec } from '../../data/moves';
import { gameState } from '../../systems/gameState';
import { followChance } from '../../systems/floorFight';
import { FOOD_STAMINA } from '../../systems/food';
import { climbChance, climbKind } from '../../systems/climbChance';
import { WRESTLER_TEMPLATES } from '../../data/roster';
import type { CombatUnit } from './types';
import { CLIMB_STAMINA, PIN_STAMINA, THROW_STAMINA, THROW_OUT_STAMINA, RIVAL } from './tuning';
import { brassKnuckles } from './corner';
import { canGoOutside, whyNotKnux, whyNotMove, whyNotTaunt } from './boutRules';
import { climbPost, rest, taunt } from './basicTurns';
import { executeClimb, pullDownClimber } from './cage';
import { groundPinSpace, warmGroundedOptions } from './groundedSpace';
import { dragPlan, runGroundedDrag } from './groundedDrag';
import { executePin } from './pins';
import { executeThrowOut } from './overTheTop';
import { exchangeBeforeTurn, foesOf, knownMoves, moverOf, victimForMove, victimOf } from './unitRules';
import { getInTheRing, goOutAfter, throwOutside } from './ringside';
import { playableSpecial } from './playableSpecial';
import { reboundPlan, runRebound, type RopeBout } from './ropeRebound';
import { runningFollowUp, takeRivalRebound } from './rivalRebound';
import { cornerDefensePlan, defendCorner } from './cornerDefense';
import { circleOpponent, circlePlan } from './circleOpponent';
import { circleFollowUps } from './circleOptions';
import { takeCoachTurn } from './practiceCoach';
import { lowBlow } from './cheating';
import { rivalGrabsChair, swingChair } from './ringsideChair';
import { underOptions, reachUnder, rivalReachesUnder } from './underTheRing';
import { rivalHoldTurn } from './submissions';
import { throwFood } from './areaMoves';
import type { AreaMovesBout } from './areaMoves';
import type { BasicTurnsBout } from './basicTurns';
import type { BoutRulesBout } from './boutRules';
import type { CageBout } from './cage';
import type { CheatingBout } from './cheating';
import type { CornerBout } from './corner';
import type { OverTheTopBout } from './overTheTop';
import type { PinsBout } from './pins';
import type { RingsideBout } from './ringside';
import type { SubmissionsBout } from './submissions';
import type { UnitRulesBout } from './unitRules';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type RivalAIBout = Pick<BattleScene, 'turnQueue' | 'scene' | 'matchToken'> &
  AreaMovesBout &
  BasicTurnsBout &
  BoutRulesBout &
  CageBout &
  CheatingBout &
  CornerBout &
  OverTheTopBout &
  PinsBout &
  RingsideBout &
  SubmissionsBout &
  UnitRulesBout &
  RopeBout;

export function executeRivalTurn(bout: RivalAIBout, rival: CombatUnit): void {
  if (bout.match?.practice) return takeCoachTurn(bout, rival);
  const foes = foesOf(bout, rival);
  if (foes.length === 0) {
    bout.checkBattleEnd();
    return;
  }
  if (!bout.hold && foes.length === 1) {
    const pending = warmGroundedOptions(bout, rival, foes[0]);
    if (pending) {
      void pending.then(() => {
        if (bout.phase === 'animating' && !rival.ko && bout.scene?.isActive() !== false) executeRivalTurn(bout, rival);
      });
      return;
    }
  }
  const planned = takeRivalRebound(rival);
  if (rivalHoldTurn(bout, rival, () => executeRivalTurn(bout, rival))) return;
  if (rival.climbing) return executeClimb(bout, rival);
  const out = bout.outside.has(rival.uid);
  const limit = countLimit(bout.match);
  if (out !== bout.outside.has(foes[0].uid)) {
    // outside, he hurries back; inside, he goes after him or waits for the count, unless there is none
    if (out)
      return rivalShoulders(bout, rival, foes[0])
        ? void apronShoulder(bout, rival, foes[0])
        : getInTheRing(bout, rival);
    const calledOut = foes.some((p) => p.waitingOutside);
    for (const p of foes) p.waitingOutside = false;
    if (rivalDives(bout, rival, foes[0])) return void apronDive(bout, rival, foes[0]);
    const follows = limit === null || Math.random() < followChance(rival.styles, calledOut);
    return follows ? goOutAfter(bout, rival) : rest(bout, rival);
  }
  if (out && limit !== null && bout.ringCount >= limit - RIVAL.countMargin) return getInTheRing(bout, rival);
  if (
    !out &&
    canGoOutside(bout) &&
    bout.totalTurns >= RIVAL.throwOutsideAfterTurns &&
    rival.sta >= THROW_OUT_STAMINA &&
    foes[0].hp < foes[0].maxHp * RIVAL.throwOutsideHpUnder &&
    Math.random() < RIVAL.throwOutside
  ) {
    return void throwOutside(bout, rival, foes[0]);
  }
  if (
    bout.match.areaMatchType === 'supermarket_brawl' &&
    rival.sta >= FOOD_STAMINA &&
    Math.random() < RIVAL.throwFood
  ) {
    return void throwFood(bout, rival, foes[Math.floor(Math.random() * foes.length)]);
  }
  const climber = foes.find((p) => p.climbing);
  if (climber && pullDownClimber(bout, rival, climber)) return;
  const swing = playableSpecial('Folding Chair');
  if (swing && rivalGrabsChair(bout, rival)) {
    const mark = foes.find((p) => bout.outside.has(p.uid) && !whyNotMove(bout, rival, p, swing));
    if (mark) return void swingChair(bout, rival, mark);
  }
  if (rivalReachesUnder(bout, rival)) {
    const mark = foes.find((p) => bout.outside.has(p.uid) && underOptions(bout, rival, p).length > 0);
    if (mark) return void reachUnder(bout, rival, mark);
  }

  const wins = gameState.data.wins;
  const inGauntlet = Boolean(bout.match.isGauntlet);
  const cage = Boolean(bout.match.isSteelCage);
  const affordablePin = !rival.turnStamina || canSpendStamina(rival, PIN_STAMINA);
  const ratio = (u: CombatUnit) => u.hp / u.maxHp;
  const beaten = foes.find((p) => p.down);
  if (beaten && rival.stance !== 'top' && Math.random() < RIVAL.finishDownedMan) {
    if (inGauntlet) return void executeThrowOut(bout, rival, beaten);
    if (cage && Math.random() < RIVAL.climbPastDownedMan) return executeClimb(bout, rival);
    if (!out || limit === null) {
      if (affordablePin && groundPinSpace(bout.stage, rival, beaten) !== 'no-room')
        return void executePin(bout, rival, beaten);
      const route = dragPlan(bout, rival, beaten);
      if (route && canSpendStamina(rival, route.stamina))
        return void runGroundedDrag(bout, rival, beaten).then((ok) => {
          if (!ok) rest(bout, rival);
        });
    }
  }
  const { pickWeakest, pin } = RIVAL;
  const weakest = [...foes].sort((a, b) => ratio(a) - ratio(b))[0];
  const target =
    Math.random() < Math.min(pickWeakest.max, pickWeakest.base + wins * pickWeakest.perWin)
      ? weakest
      : foes[Math.floor(Math.random() * foes.length)];

  const inRing = bout.match.format === '1v1' && !cage && !inGauntlet && bout.hasRopes();
  if (planned.id && planned.allowance && inRing) {
    const move = knownMoves(rival).find((m) => m.id === planned.id);
    if (move) {
      rival.ropeRebound = planned.allowance;
      if (!whyNotMove(bout, rival, target, move)) return void bout.takeTurnWith(rival, target, move);
      rival.ropeRebound = undefined;
    }
  }

  const low = playableSpecial('Low Blow');
  if (rival.stance !== 'top') {
    const worn = ratio(target) <= RIVAL.wornHpUnder;
    if (
      !inGauntlet &&
      !isBrawl(bout.match) &&
      (!out || limit === null) &&
      target.stance === 'down' &&
      affordablePin &&
      groundPinSpace(bout.stage, rival, target) !== 'no-room' &&
      ratio(target) <= pin.hpUnder &&
      bout.totalTurns >= pin.afterTurns &&
      Math.random() < Math.min(pin.max, pin.base + wins * pin.perWin)
    ) {
      return void executePin(bout, rival, target);
    }
    if (bout.totalTurns >= RIVAL.cheatAfterTurns && Math.random() < rivalCheatChance(bout.match, rival.styles)) {
      if (!isBrawl(bout.match) && !out && target.stance === 'down' && worn && affordablePin)
        return void executePin(bout, rival, target, { feetOnRopes: true });
      if (low && !whyNotMove(bout, rival, target, low)) return void lowBlow(bout, rival, target);
    }
    if (
      worn &&
      inGauntlet &&
      target.stance !== 'top' &&
      rival.sta >= THROW_STAMINA &&
      Math.random() < RIVAL.throwOverTheTop
    ) {
      return void executeThrowOut(bout, rival, target);
    }
    if (worn && cage && rival.sta >= CLIMB_STAMINA && Math.random() < RIVAL.climbCage) return executeClimb(bout, rival);
    if (
      !spentTurnStamina(rival) &&
      (rival.sta < RIVAL.restUnderStamina ||
        (rival.sta < rival.maxSta * RIVAL.restUnderShare && Math.random() < RIVAL.restWhenTired))
    )
      return rest(bout, rival);
    if (wantsToFly(bout, rival, target)) return climbPost(bout, rival);
    if (
      !whyNotTaunt(rival) &&
      rival.momentum < RIVAL.tauntUnderMomentum &&
      target.stance !== 'up' &&
      Math.random() < RIVAL.taunt
    )
      return taunt(bout, rival);
  }
  if (bout.knuckles.has('rival') && !whyNotKnux(bout, rival, target)) return void brassKnuckles(bout, rival, target);
  if (bout.blind === 'rival' && low && !whyNotMove(bout, rival, target, low)) return void lowBlow(bout, rival, target);
  const move = pickRivalMove(bout, rival, target);
  const route =
    !planned.id &&
    inRing &&
    rival.spatialContinuity &&
    bout.totalTurns > 0 &&
    reboundPlan(rival, target, bout.stage.ring);
  if (route) {
    const follow = runningFollowUp(
      knownMoves(rival),
      move,
      moverOf(rival),
      victimOf(target),
      route.stamina,
      rival.turnStamina?.remaining
    );
    if (follow) {
      rival.rivalRopeFollowUp = follow.id;
      return void runRebound(bout, rival, target);
    }
  }
  if (move) return void bout.takeTurnWith(rival, target, move);
  if (rival.turnStamina && inRing && !bout.hold && target.stance === 'back') {
    const circle = circlePlan(rival, target, 'front', bout.stage.ring);
    if (circle && circleFollowUps(rival, target, circle, knownMoves(rival), availableStamina(rival)).length) {
      const token = bout.matchToken;
      return void circleOpponent(bout, rival, target, 'front', (cost) => debitStamina(rival, cost)).then((outcome) => {
        if (bout.matchToken !== token || !bout.scene.isActive() || bout.phase !== 'animating') return;
        const follow = outcome === 'done' ? pickRivalMove(bout, rival, target) : null;
        if (follow) void bout.takeTurnWith(rival, target, follow);
        else bout.finishTurn(rival);
      });
    }
  }

  if (groundPinSpace(bout.stage, rival, target) === 'no-room') {
    const route = dragPlan(bout, rival, target);
    if (route && canSpendStamina(rival, route.stamina))
      return void runGroundedDrag(bout, rival, target).then((ok) => {
        if (!ok) rest(bout, rival);
      });
  }
  if (
    target.stance === 'top' &&
    rival.spatialContinuity &&
    inRing &&
    bout.hasRopes() &&
    !bout.match.isSteelCage &&
    cornerDefensePlan(rival, target, bout.stage.ring)
  )
    return void defendCorner(bout, rival, target);
  rest(bout, rival);
}

/** Worth climbing only when he has a dive he can pay for that works on the man as he is now. */
export function wantsToFly(bout: RivalAIBout, rival: CombatUnit, target: CombatUnit): boolean {
  if (!bout.hasRopes() || bout.totalTurns === 0 || (rival.turnStamina && !canSpendStamina(rival, CLIMB_POST_STAMINA)))
    return false;
  const post = postAction(
    knownMoves(rival),
    moverOf(rival),
    victimOf(target),
    exchangeBeforeTurn(bout.turnQueue, rival)
  );
  const kind = climbKind(WRESTLER_TEMPLATES[rival.templateId]?.archetype, rival.styles);
  return post.key === 'post' && post.locked === null && Math.random() < climbChance(kind, target.stance);
}

export function pickRivalMove(bout: RivalAIBout, rival: CombatUnit, target: CombatUnit): MoveSpec | null {
  const recent = bout.recentMoves.get(rival.uid) ?? [];
  const sharp = Math.min(1, RIVAL.sharpness.base + gameState.data.wins * RIVAL.sharpness.perWin);
  const options = knownMoves(rival)
    .filter((m) => !whyNotMove(bout, rival, target, m))
    // Nothing heavy before the player has had a turn
    .filter((m) => bout.totalTurns > 0 || m.group === 'strike')
    .map((m) => {
      const odds = landChance(m, rival, victimForMove(m, rival, target), recent.filter((id) => id === m.id).length);
      const own = rival.moves.some((x) => getMove(x.name).id === m.id) ? RIVAL.ownMoveWeight : 1;
      const hold = m.group === 'hold' && target.hp / target.maxHp < RIVAL.holdHpUnder ? RIVAL.holdWeight : 1;
      // Better opposition leans harder on what is likely to hurt
      return {
        m,
        w:
          Math.pow(m.rules.power * odds * hold, 1 + sharp * 2) * own * (recent.includes(m.id) ? RIVAL.repeatWeight : 1),
      };
    });
  let pick = Math.random() * options.reduce((s, o) => s + o.w, 0);
  for (const o of options) {
    pick -= o.w;
    if (pick <= 0) return o.m;
  }
  return options[0]?.m ?? null;
}
