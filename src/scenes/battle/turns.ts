// Whose turn it is: order, tags, second wind, and handing over to the next man.
import {
  alternateTurns,
  DOWN_CHANCES,
  isBrawl,
  giveUpChance,
  manForTurn,
  type Side,
  TURNS_BEFORE_TAG,
} from '../../systems/matchRules';
import { fallCostsTurn } from '../../systems/knockOff';
import { escapeFromTopChance, recoverChance, TURN_BREATHER } from '../../systems/moveRules';
import { banter } from '../../data/banter';
import { sound } from '../../systems/audio';
import { POSE } from '../../systems/paperDoll';
import { gameState } from '../../systems/gameState';
import { inHospital } from '../../systems/hospital';
import { pickCompetingAmbushCandidate } from '../../systems/worldSimulation';
import type { CombatUnit } from './types';
import { addCrowdHype, getBackUp, recordFall } from './falls';
import { applyUnitFacing, goHome, restingSpot, setIdleExpression, standUp } from './posing';
import { conditionOf, foesOf } from './unitRules';
import { countThemOut } from './ringside';
import { executeRivalTurn } from './rivalAI';
import { managerTurn } from './corner';
import { mopUp } from './clerk';
import { othersFight } from './overTheTop';
import { say, showFloatingText, spawnImpactBurst } from './effects';
import { triggerCompetingStableAmbush } from './runIn';
import { usesApron } from './boutRules';
import { wait, walk } from './timing';
import { AMBUSH_CHANCE, SECOND_WIND, HYPE, SPEED_JITTER, AMBUSH_FROM_EXCHANGE, LOCKDOWN } from './tuning';
import type { BoutRulesBout } from './boutRules';
import type { CornerBout } from './corner';
import type { EffectsBout } from './effects';
import type { FallsBout } from './falls';
import type { OverTheTopBout } from './overTheTop';
import type { PosingBout } from './posing';
import type { RingsideBout } from './ringside';
import type { RivalAIBout } from './rivalAI';
import type { RunInBout } from './runIn';
import type { TimingBout } from './timing';
import type { UnitRulesBout } from './unitRules';
import type { BattleScene } from '../BattleScene';

/** Anything handed over passes in front of the men. */
const STEP_IN_MS = 380;

/** All this module may touch of the scene. */
export type TurnsBout = Pick<
  BattleScene,
  | 'ambushTriggered'
  | 'bankAlarmTriggered'
  | 'brawledFor'
  | 'getUnit'
  | 'hpAtTurnStart'
  | 'turnQueue'
  | 'turnsThisExchange'
> &
  BoutRulesBout &
  CornerBout &
  EffectsBout &
  FallsBout &
  OverTheTopBout &
  PosingBout &
  RingsideBout &
  RivalAIBout &
  RunInBout &
  TimingBout &
  UnitRulesBout;

export function startTurns(bout: TurnsBout): void {
  if (bout.checkBattleEnd()) return;
  if (bout.brawl && bout.brawledFor !== bout.exchange) {
    bout.brawledFor = bout.exchange;
    void othersFight(bout).then(() => bout.startTurns());
    return;
  }

  // Random competing stable ambush once both sides have had a go (much higher rate when Champion!)
  const ambushChance = gameState.data.champion ? AMBUSH_CHANCE.champion : AMBUSH_CHANCE.other;
  if (
    !bout.match.isGauntlet &&
    !bout.match.isDoubleCross &&
    !bout.ambushTriggered &&
    bout.outside.size === 0 &&
    bout.exchange >= AMBUSH_FROM_EXCHANGE &&
    Math.random() < ambushChance
  ) {
    const inMatchIds = new Set<string>([
      ...bout.players.map((p) => p.templateId),
      ...bout.rivals.map((r) => r.templateId),
    ]);
    const candidate = pickCompetingAmbushCandidate(
      gameState.data.rivalStables,
      bout.match.rivalStableId,
      inMatchIds,
      (id) => gameState.isWrestlerJailed(id) || inHospital(gameState.data, id)
    );
    bout.ambushTriggered = true;
    // Only spend a protection charge or run the ambush if an eligible ambusher actually exists!
    if (candidate) {
      if (gameState.consumeProtectionCharge()) {
        // Hired Security/Bodyguards intercept and block the ambush!
        bout.phase = 'animating';
        sound.playSfx('sfx_crowd_pop', { volume: 0.7 });
        addCrowdHype(bout, HYPE.ambush);
        bout.logText = `SECURITY BLOCKED AMBUSH! Your hired bodyguards tossed ${candidate.stableName} out of the arena! (${gameState.data.protectionMatches} left)`;
        bout.emitSnapshot();
        bout.time.delayedCall(1100, () => bout.startTurns());
        return;
      }
      triggerCompetingStableAmbush(bout, candidate);
      return;
    }
  }

  const active = [
    ...bout.players.filter((u) => !u.ko && u.activeSlot >= 0),
    ...bout.rivals.filter((u) => !u.ko && u.activeSlot >= 0),
  ];
  active.sort((a, b) => b.spd - a.spd + (Math.random() - 0.5) * SPEED_JITTER);
  const mine = active.filter((u) => u.team === 'player').map((u) => u.uid);
  const theirs = active.filter((u) => u.team === 'rival').map((u) => u.uid);
  const first = active[0]?.team ?? 'player';
  if (bout.match.isGauntlet) bout.turnQueue = active.map((u) => u.uid);
  else if (usesApron(bout)) {
    // Which man takes the turn is settled when it comes up: he may have been tagged out by then
    const sides = alternateTurns(['side:player'], ['side:rival']);
    if (first === 'rival') sides.reverse();
    const turns = mine.length > 1 || theirs.length > 1 ? TURNS_BEFORE_TAG : 1;
    bout.turnQueue = Array.from({ length: turns }, () => sides).flat();
  } else bout.turnQueue = first === 'player' ? alternateTurns(mine, theirs) : alternateTurns(theirs, mine);
  bout.advanceTurn();
}

export function everyoneHasGone(bout: TurnsBout): void {
  if (bout.checkBattleEnd()) return;

  bout.exchange += 1;
  bout.turnsThisExchange = 0;
  void mopUp(bout);

  // A spent man gets a second wind once everybody has had a go
  const secondWind: string[] = [];
  for (const u of [...bout.players, ...bout.rivals]) {
    if (!u.ko && u.activeSlot >= 0 && u.sta <= SECOND_WIND.atOrUnder) {
      u.sta = Math.min(u.maxSta, u.sta + SECOND_WIND.gain);
      setIdleExpression(u);
      secondWind.push(u.name);
    }
  }
  bout.phase = 'animating';
  if (bout.match.areaMatchType === 'vault_heist') {
    bout.bankTurnsLeft = Math.max(0, bout.bankTurnsLeft - 1);
    if (bout.bankTurnsLeft === 0 && !bout.bankAlarmTriggered) {
      bout.bankAlarmTriggered = true;
      gameState.data.wantedLevel = Math.min(LOCKDOWN.maxWanted, gameState.data.wantedLevel + 1);
      for (const r of bout.rivals) {
        if (!r.ko) {
          r.strike = Math.round(r.strike * LOCKDOWN.rivalAttack);
          r.grapple = Math.round(r.grapple * LOCKDOWN.rivalAttack);
        }
      }
      bout.logText = `SECURITY LOCKDOWN!! Bank alarm triggered — Rivals reinforced (+${Math.round((LOCKDOWN.rivalAttack - 1) * 100)}% ATK) & +1 Wanted Heat!`;
    } else {
      bout.logText = `VAULT ALARM IN ${bout.bankTurnsLeft}! Finish fast for the speed bonus!`;
    }
  } else if (secondWind.length > 0) {
    bout.logText = `${secondWind.join(' and ')} ${secondWind.length > 1 ? 'get' : 'gets'} a second wind!`;
  } else {
    bout.startTurns();
    return;
  }
  bout.emitSnapshot();
  bout.time.delayedCall(700, () => bout.startTurns());
}

export function advanceTurn(bout: TurnsBout): void {
  if (bout.checkBattleEnd()) return;
  if (changeMen(bout)) {
    bout.time.delayedCall(STEP_IN_MS, () => bout.advanceTurn());
    return;
  }

  while (bout.turnQueue.length > 0) {
    const next = bout.turnQueue.shift()!;
    const u = next.startsWith('side:')
      ? manUp(bout, next === 'side:player' ? bout.players : bout.rivals)
      : bout.getUnit(next);
    if (!u || u.ko || u.activeSlot < 0) continue;

    if (countThemOut(bout)) return;
    u.guarding = false;
    bout.hpAtTurnStart = new Map([...bout.players, ...bout.rivals].map((m) => [m.uid, m.hp]));
    bout.activeUnitUid = u.uid;
    bout.turnsThisExchange += 1;
    u.sta = Math.min(u.maxSta, u.sta + TURN_BREATHER);

    if (u !== bout.hold?.on && u !== bout.hold?.by && !pullsHimselfTogether(bout, u)) {
      bout.phase = 'animating';
      bout.emitSnapshot();
      bout.time.delayedCall(700, () => bout.advanceTurn());
      return;
    }
    for (const foe of foesOf(bout, u)) {
      if (foe.down) foe.downChances += 1;
    }
    const ready = u.onApron ? tagIn(bout, u) : Promise.resolve();
    void ready.then(() => managerTurn(bout, u)).then(() => takeTurn(bout, u));
    return;
  }

  // Everyone active has acted once -> go again
  everyoneHasGone(bout);
}

export function manUp(bout: TurnsBout, team: CombatUnit[]): CombatUnit | undefined {
  const men = team.filter((m) => !m.ko && m.activeSlot >= 0);
  const tied = men.find((m) => m === bout.hold?.on || m === bout.hold?.by);
  if (tied) return tied;
  return bout.getUnit(manForTurn(men.map((m) => ({ ...m, canLeave: m.stance === 'up' && !m.down && !m.climbing }))));
}

/** The tired man walks to his corner and slaps his partner's hand before they change places. */
export async function tagIn(bout: TurnsBout, fresh: CombatUnit): Promise<void> {
  const mates = fresh.team === 'player' ? bout.players : bout.rivals;
  const tired = mates.find((m) => m !== fresh && !m.ko && m.activeSlot >= 0 && !m.onApron);
  bout.phase = 'animating';
  bout.logText = tired ? `${tired.name} tags in ${fresh.name}!` : `${fresh.name} steps in!`;
  bout.emitSnapshot();
  if (tired?.sprite && fresh.sprite) {
    const side = fresh.team === 'player' ? 1 : -1;
    const x = fresh.sprite.x + side * fresh.visibleHeight * 0.62;
    await walk(bout, tired, x, Math.max(bout.ringBox.top, fresh.homeY), 700);
    tired.sprite.setFlipX(side > 0).setFrame(POSE.TAG);
    fresh.sprite.setFrame(POSE.TAG);
    await wait(bout, 120);
    sound.playSfx('sfx_hit', { volume: 0.5 });
    spawnImpactBurst(
      bout,
      (tired.sprite.x + fresh.sprite.x) / 2,
      fresh.sprite.y - fresh.visibleHeight * 0.6,
      0xffd447,
      6
    );
    showFloatingText(bout, x, fresh.sprite.y - fresh.visibleHeight * 1.05, 'TAG!', '#ffd447');
    await wait(bout, 320);
    tired.turnsIn = 0;
  }
  fresh.turnsIn = 0;
  changeMen(bout, fresh);
  await wait(bout, STEP_IN_MS);
  if (tired) await say(bout, fresh, banter('tag'), 750);
}

export function takeTurn(bout: TurnsBout, u: CombatUnit): void {
  u.turnsIn += 1;
  if (u.team === 'player') {
    bout.totalTurns += 1;
    bout.phase = 'player_menu';
    bout.logText = `${u.name.toUpperCase()}'S TURN!`;
    bout.emitSnapshot();
    return;
  }
  bout.phase = 'animating';
  bout.emitSnapshot();
  bout.time.delayedCall(360, () => executeRivalTurn(bout, u));
}

/**
 * Brings a man in for his turn and sends his standing partners out. With nobody named, it only makes
 * sure each side has somebody in the ring. True when anyone had to move.
 */
export function changeMen(bout: TurnsBout, entering?: CombatUnit): boolean {
  if (!usesApron(bout)) return false;
  const next = new Map<CombatUnit, boolean>();
  for (const team of [bout.players, bout.rivals]) {
    const men = team.filter((m) => !m.ko && m.activeSlot >= 0);
    if (entering && men.includes(entering)) {
      // A man who is down, dazed or on the turnbuckle cannot leave
      for (const m of men) next.set(m, m !== entering && (m.onApron || m.stance === 'up'));
    } else if (men.length > 0 && men.every((m) => m.onApron)) next.set(men[0], false);
  }
  const moving = [...next].filter(([m, out]) => m.onApron !== out);
  if (moving.length === 0) return false;
  const from = [...bout.players, ...bout.rivals].map((m) => ({ m, x: m.sprite?.x ?? 0, y: m.sprite?.y ?? 0 }));
  for (const [m, out] of moving) m.onApron = out;
  bout.phase = 'animating';
  bout.logText = entering ? `${entering.name} steps in!` : bout.logText;
  bout.layoutArena();
  for (const { m, x, y } of from) {
    if (!m.sprite || m.ko || m.activeSlot < 0) continue;
    const rest = restingSpot(bout, m);
    m.sprite.setPosition(x, y);
    if (Math.hypot(rest.x - x, rest.y - y) < 2) continue;
    if (next.has(m) && m.stance === 'up') {
      void walk(bout, m, rest.x, rest.y, STEP_IN_MS - 60).then(() => {
        applyUnitFacing(m);
        setIdleExpression(m);
      });
      continue;
    }
    bout.tweens.add({
      targets: m.sprite,
      x: rest.x,
      y: rest.y,
      duration: STEP_IN_MS - 60,
      ease: 'Sine.easeInOut',
      onComplete: () => setIdleExpression(m),
    });
  }
  bout.emitSnapshot();
  return true;
}

/** A man who is down or turned around may lose his turn. He never loses two in a row to the same fall. */
export function pullsHimselfTogether(bout: TurnsBout, u: CombatUnit): boolean {
  const fell = fallCostsTurn(u);
  if (u.down) {
    if (u.downChances < DOWN_CHANCES) {
      bout.logText = `${u.name} is still down!`;
      return false;
    }
    getBackUp(bout, u);
    bout.logText = `${u.name.toUpperCase()} GETS BACK TO HIS FEET!`;
    sound.playSfx('sfx_crowd_pop', { volume: 0.6 });
    return false;
  }
  if (u.stance !== 'down' && u.stance !== 'back') return true;
  // Somebody is up top over him: he sometimes moves in time, more often the fresher he is
  const beingAimedAt = u.stance === 'down' && foesOf(bout, u).some((f) => f.stance === 'top');
  const stays =
    fell ||
    (beingAimedAt
      ? Math.random() >= escapeFromTopChance(conditionOf(u))
      : u.stunned < 1 && Math.random() >= recoverChance(conditionOf(u)));
  if (stays) {
    u.stunned += 1;
    bout.logText = u.stance === 'down' ? `${u.name} can't get up yet!` : `${u.name} is dazed and facing the wrong way!`;
    return false;
  }
  standUp(bout, u);
  return true;
}

/** Everybody back to his place, whole ring in view, next man's turn. */
/** Outside the ring a man who is flattened is finished, and a badly hurt one may give up. */
export function settleBrawl(bout: TurnsBout, attacker: CombatUnit): void {
  if (!isBrawl(bout.match)) return;
  for (const u of [...bout.players, ...bout.rivals]) {
    if (u.ko || u.activeSlot < 0) continue;
    const out = u.down;
    // only rivals give up on their own; the player decides for his man (Run away) (owner, December 26)
    const quits =
      !out &&
      u.team === 'rival' &&
      u.team !== attacker.team &&
      u.hp < (bout.hpAtTurnStart.get(u.uid) ?? u.hp) &&
      Math.random() < giveUpChance(conditionOf(u));
    if (!out && !quits) continue;
    const other: Side = u.team === 'player' ? 'rival' : 'player';
    recordFall(
      bout,
      other,
      u,
      out ? `${attacker.name} knocked out ${u.name}` : `${u.name} gave up to ${attacker.name}`,
      out ? 'ko' : 'quit',
      attacker
    );
    // a man who quits says so himself (owner, December 26); the line only describes it
    bout.logText = out ? `${u.name.toUpperCase()} IS OUT COLD!!` : `${u.name} waves it off.`;
    u.sprite?.setAngle(0).setFrame(out ? POSE.FLAT : POSE.EXHAUSTED);
    if (!out) void say(bout, u, banter('quit'), 1600);
    bout.emitSnapshot();
  }
}

export function finishTurn(bout: TurnsBout, attacker: CombatUnit): void {
  if (bout.blind === attacker.team) bout.blind = null;
  attacker.climbing = false;
  settleBrawl(bout, attacker);
  if (bout.checkBattleEnd()) return;
  bout.stage.focus(null);
  bout.stage.refereeHome();
  let walking = 0;
  for (const u of [...bout.players, ...bout.rivals]) {
    if (!u.sprite || u.ko || u.activeSlot < 0 || u.climbing || bout.tweens.isTweening(u.sprite)) continue;
    if (u === bout.hold?.by || u === bout.hold?.on) continue;
    u.sprite.setAngle(0);
    applyUnitFacing(u);
    setIdleExpression(u);
    walking = Math.max(walking, goHome(bout, u, 240));
  }
  bout.time.delayedCall(Math.max(440, walking + 120), () => {
    bout.layoutArena();
    bout.advanceTurn();
  });
}
