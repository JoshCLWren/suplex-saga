// What a finished match pays or costs, and what to aim for next.
import { WRESTLER_TEMPLATES } from '../../data/roster';
import type { MatchDef, TitleTier, WrestlerState } from '../../types';
import { awardChampionship, syncLegacyTitleFlags } from '../championships';
import { recordOverworldAssist, recordSharedVictory } from '../relationships';
import {
  applyDefeatLoyaltyLoss,
  evaluatePromisesAfterMatch,
  grantWrestlerXp,
  imprisonWrestler,
  releaseWrestlerFromJail,
  resolveBetrayalDefeat,
  resolveBetrayalVictory,
} from '../worldSimulation';
import { pickDojoScouts, type MatchPopularitySummary, type DefeatStakesSummary } from './defaults';
import type { GameStateManager } from '../gameState';

/** All this module may touch of the game state. */
export type ResultsState = Pick<
  GameStateManager,
  | 'adjustMorality'
  | 'bookTitleShot'
  | 'checkPopularityTitleShots'
  | 'data'
  | 'dismissWrestler'
  | 'getActiveRevengePactBlockingTarget'
  | 'getRuleBreakerPayoutMultiplier'
  | 'healAllFull'
  | 'imprisonPlayer'
  | 'isWrestlerJailed'
  | 'pushNews'
  | 'recordGoalProgress'
  | 'recruitWrestlerWithCondition'
  | 'saveNow'
  | 'simulateOverworldRivalClash'
>;

export function rollPostMatchMoment(gs: ResultsState): {
  kind: 'celebration' | 'humiliation';
  title: string;
  description: string;
  moralityDelta: number;
  popDelta: number;
} {
  const isHeel = gs.data.morality < 0;
  if (isHeel) {
    const humiliations = [
      {
        title: 'POST-BELL CHAIR BEATDOWN!',
        description: 'You fold a steel chair over your fallen rival after the 3-count while the crowd rains down boos!',
        moralityDelta: -4,
        popDelta: -2,
      },
      {
        title: 'MOCKING FOOT-ON-CHEST POSE!',
        description: 'You plant a boot on your defeated opponent’s chest and trash-talk the front row!',
        moralityDelta: -3,
        popDelta: -1,
      },
      {
        title: 'RUTHLESS SPOTLIGHT STEAL!',
        description: 'You snatch the house mic and bury your rival’s entire stable in front of the cameras!',
        moralityDelta: -4,
        popDelta: -2,
      },
      {
        title: 'STOMP-OUT HUMILIATION!',
        description: 'You toss your defeated rival under the bottom rope and laugh as security scrambles!',
        moralityDelta: -5,
        popDelta: -2,
      },
    ];
    const pick = humiliations[Math.floor(Math.random() * humiliations.length)];
    gs.adjustMorality(pick.moralityDelta);
    gs.data.popularity = Math.max(0, gs.data.popularity + pick.popDelta);
    return { kind: 'humiliation', ...pick };
  }

  const celebrations = [
    {
      title: 'TURNBUCKLE CROWD SALUTE!',
      description: 'You climb the top turnbuckle and pump your fists as the entire arena chants your name!',
      moralityDelta: 3,
      popDelta: 3,
    },
    {
      title: 'RINGSIDE HIGH-FIVE LAP!',
      description: 'You slap hands with fans all around the guardrail in a pure babyface celebration!',
      moralityDelta: 4,
      popDelta: 4,
    },
    {
      title: 'RESPECTFUL HANDSHAKE!',
      description: 'You help your beaten opponent to their feet and shake hands — the crowd applauds!',
      moralityDelta: 5,
      popDelta: 3,
    },
    {
      title: 'PYRO VICTORY POSE-DOWN!',
      description: 'Gold sparks erupt behind you as you strike a championship pose center-ring!',
      moralityDelta: 2,
      popDelta: 4,
    },
  ];
  const pick = celebrations[Math.floor(Math.random() * celebrations.length)];
  gs.adjustMorality(pick.moralityDelta);
  gs.data.popularity += pick.popDelta;
  gs.checkPopularityTitleShots();
  return { kind: 'celebration', ...pick };
}

export function applyMatchVictory(
  gs: ResultsState,
  match: MatchDef,
  metrics: {
    totalTurns: number;
    totalMoves: number;
    crowdHype: number;
    remainingHpRatio: number;
    eliminations?: number;
    participatedIds?: string[];
    koPlayerIds?: string[];
    pinSavedIds?: string[];
    cheatedInMatch?: boolean;
    byDisqualification?: boolean;
    byCountout?: boolean;
    stars?: number;
  }
): {
  levelUps: string[];
  cashEarned: number;
  xpEarned: number;
  popSummary: MatchPopularitySummary;
} {
  gs.data.wins += 1;
  gs.data.totalWorldMatches = (gs.data.totalWorldMatches ?? 0) + 1;

  const bonusElimCash = match.isGauntlet ? (metrics.eliminations ?? 0) * 15 : 0;
  const beltsHeld = (['singles', 'tag', 'trios'] as TitleTier[]).filter((t) => gs.data.titles[t]).length;
  const championBonusCash = beltsHeld > 0 ? Math.round(match.rewardCash * (0.4 + (beltsHeld - 1) * 0.15)) : 0;
  let cashEarned = match.rewardCash + bonusElimCash + championBonusCash;

  cashEarned = Math.round(cashEarned * (gs.data.salaryMultiplier || 1.0));

  const rbMult = gs.getRuleBreakerPayoutMultiplier();
  const ruleBreakerPenaltyPct = Math.round((1 - rbMult) * 100);
  cashEarned = Math.max(20, Math.round(cashEarned * rbMult));

  if (!metrics.cheatedInMatch) {
    gs.adjustMorality(4);
    gs.recordGoalProgress('win_clean', 1);
  }
  if (match.isHardcore || match.isSteelCage || match.areaMatchType) {
    gs.recordGoalProgress('win_hardcore', 1);
  }

  let managerNote: string | undefined;
  if (gs.data.activeManagerId === 'eddie_vane') {
    cashEarned = Math.round(cashEarned * 1.35);
    managerNote = 'Eddie Vane: +35% Cash, -6 Popularity';
  } else if (gs.data.activeManagerId === 'glamour_gus') {
    cashEarned = Math.max(15, Math.round(cashEarned * 0.6));
    managerNote = 'Glamour Gus: +50% Popularity, -40% Cash Cut';
  }

  gs.data.cash += cashEarned;
  gs.data.playerRankPoints += match.isChampionship ? 120 : match.isGauntlet ? 140 : 65;

  if (!gs.data.completedMatches.includes(match.id)) {
    gs.data.completedMatches.push(match.id);
  }

  // Bank Vault Heist carries elevated criminal consequences even on victory!
  if (match.areaMatchType === 'vault_heist') {
    gs.data.wantedLevel = Math.min(5, gs.data.wantedLevel + 1);
    gs.adjustMorality(-10);
    gs.pushNews(`VAULT HEIST COMPLETE! Escaped with $${cashEarned} (+1 Wanted Heat, +10 Heel)!`);
  }

  if (match.isDoubleCross && match.turncoatId) {
    gs.data.pendingDoubleCrossId = null;
    gs.data.pendingBetrayalReason = null;
    const outcomeMsg = resolveBetrayalVictory(gs.data, match.turncoatId);
    gs.pushNews(`CRUSHED THE DOUBLE-CROSS! ${outcomeMsg}`);
  }

  // Record individual losses on participating rival wrestlers
  for (const r of match.rivals) {
    const rw = gs.data.wrestlers[r.id];
    if (rw) {
      rw.losses += 1;
      grantWrestlerXp(rw, Math.round(match.rewardXp * 0.35));
    }
  }

  if (match.rivalStableId) {
    const rs = gs.data.rivalStables.find((s) => s.id === match.rivalStableId);
    if (rs) {
      rs.losses += 1;
      rs.rankPoints = Math.max(700, rs.rankPoints - 40);
    }
  }

  const participatedList =
    metrics.participatedIds && metrics.participatedIds.length > 0 ? metrics.participatedIds : [gs.data.rosterIds[0]];

  // A title cannot change hands on a disqualification or a count-out: the champion keeps it and the shot stays open
  if (match.titleTier && (metrics.byDisqualification || metrics.byCountout)) {
    gs.pushNews(
      `${gs.data.stableName} won by ${metrics.byCountout ? 'count-out' : 'disqualification'}. The title does not change hands.`
    );
  } else if (match.titleTier) {
    const slotCount = match.titleTier === 'singles' ? 1 : match.titleTier === 'tag' ? 2 : 3;
    const beltWinners = participatedList.filter((id) => gs.data.rosterIds.includes(id)).slice(0, slotCount);
    if (beltWinners.length === 0) beltWinners.push(gs.data.rosterIds[0]);
    awardChampionship(
      gs.data,
      match.titleTier,
      beltWinners,
      gs.data.stableName,
      match.venueName,
      metrics.cheatedInMatch ? 'Dirty Pinfall' : 'Clean Victory'
    );
    gs.data.titleShots[match.titleTier] = false;
    delete gs.data.titleShotRoutes[match.titleTier];
    gs.pushNews(`${gs.data.stableName} WON THE ${match.titleTier.toUpperCase()} CHAMPIONSHIP!`);
  }

  if (match.isRoyal) {
    gs.pushNews(`${gs.data.stableName} WON THE BATTLE ROYAL!`);
  } else if (match.isGauntlet) {
    gs.data.battleRoyalAvailable = false;
    if (!gs.data.titleShots.singles) gs.bookTitleShot('singles', 'gauntlet');
    gs.pushNews(`${gs.data.stableName} WON THE 20-MAN GAUNTLET! Free Title Shot earned!`);
  } else if (!gs.data.battleRoyalAvailable && Math.random() < 0.28) {
    gs.data.battleRoyalAvailable = true;
    gs.pushNews(`SPECIAL EVENT! A 20-Man Gauntlet just opened at the Ring!`);
  }

  const riotFreedIds: string[] = [];
  if (match.isJailBreak && gs.data.inJail) {
    releaseWrestlerFromJail(gs.data, gs.data.rosterIds[0], 'dojo', 'riot');
    riotFreedIds.push(gs.data.rosterIds[0]);
    gs.pushNews(`EARLY RELEASE! Won ${match.name} and walked out of County Jail!`);
  }
  if (match.isJailbreakRiot) {
    releaseWrestlerFromJail(gs.data, gs.data.rosterIds[0], 'dojo', 'riot');
    riotFreedIds.push(gs.data.rosterIds[0]);
    gs.data.wantedLevel = Math.min(5, gs.data.wantedLevel + 1);
    gs.data.ruleBreakerXp += 1;
    gs.data.ruleBreakerLevel = Math.min(5, Math.floor(gs.data.ruleBreakerXp / 2));
    const targetId = match.jailbreakTargetId;
    if (targetId && match.jailbreakTargetIsStablemate) {
      releaseWrestlerFromJail(gs.data, targetId, 'dojo', 'riot');
      riotFreedIds.push(targetId);
      const freedW = gs.data.wrestlers[targetId];
      if (freedW) freedW.loyalty = Math.min(100, freedW.loyalty + 15);
      recordOverworldAssist(gs.data, gs.data.rosterIds[0], targetId, 'Rescued in Jailbreak Riot');
      const tpl = WRESTLER_TEMPLATES[targetId];
      gs.pushNews(
        `JAILBREAK RIOT SUCCESS!! Busted ${tpl?.name ?? 'stablemate'} out for FREE (+15 Loyalty, +1 Wanted Heat)!`
      );
    } else if (targetId && gs.isWrestlerJailed(targetId)) {
      const revenge = gs.getActiveRevengePactBlockingTarget(targetId);
      releaseWrestlerFromJail(gs.data, targetId, revenge ? 'arena' : 'dojo', 'riot');
      riotFreedIds.push(targetId);
      const tpl = WRESTLER_TEMPLATES[targetId];
      const taken = new Set<string>([
        targetId,
        ...gs.data.rosterIds,
        ...gs.data.dojoScoutIds,
        ...gs.data.jailedWrestlerIds,
      ]);
      gs.data.rivalStables.forEach((s) => s.memberIds.forEach((id) => taken.add(id)));
      const nextInmate = pickDojoScouts(taken, 1)[0];
      if (nextInmate) imprisonWrestler(gs.data, nextInmate, 'Street brawl arrest');

      if (
        gs.data.rosterIds.length < (gs.data.maxRosterSize || 4) &&
        !gs.data.rosterIds.includes(targetId) &&
        !revenge
      ) {
        if (gs.recruitWrestlerWithCondition(targetId, { initialLoyalty: 85 })) {
          gs.pushNews(
            `JAILBREAK RIOT!! Busted ${tpl?.name ?? 'inmate'} out for $0 bail — joined your stable with 85 Loyalty! (+1 Wanted Heat)`
          );
        } else {
          gs.pushNews(`JAILBREAK RIOT!! Busted ${tpl?.name ?? 'inmate'} out of County Jail! (+1 Wanted Heat)`);
        }
      } else {
        gs.pushNews(`JAILBREAK RIOT!! Busted ${tpl?.name ?? 'inmate'} out of County Jail! (+1 Wanted Heat)`);
      }
    } else if (gs.data.jailedRosterIds.length > 0) {
      const freedId = gs.data.jailedRosterIds[0];
      releaseWrestlerFromJail(gs.data, freedId, 'dojo', 'riot');
      riotFreedIds.push(freedId);
      const freedW = gs.data.wrestlers[freedId];
      if (freedW) freedW.loyalty = Math.min(100, freedW.loyalty + 15);
      recordOverworldAssist(gs.data, gs.data.rosterIds[0], freedId, 'Rescued in Jailbreak Riot');
      const tpl = WRESTLER_TEMPLATES[freedId];
      gs.pushNews(
        `JAILBREAK RIOT SUCCESS!! Busted ${tpl?.name ?? 'stablemate'} out for FREE (+15 Loyalty, +1 Wanted Heat)!`
      );
    }
  } else if (!metrics.cheatedInMatch && gs.data.wantedLevel > 0 && match.areaMatchType !== 'vault_heist') {
    gs.data.wantedLevel = Math.max(0, gs.data.wantedLevel - 1);
  }
  if (match.areaMatchType === 'supermarket_brawl') {
    gs.data.inventory.protein_shake += 1;
    gs.data.inventory.electrolyte += 1;
    gs.pushNews(`AISLE LOOT! Grabbed +1 Protein Shake & +1 Electro-Bolt from the Supermarket Brawl!`);
  }

  const turns = Math.max(1, metrics.totalTurns);
  const ratio = metrics.totalMoves / turns;
  const decisiveness = Math.round(metrics.remainingHpRatio * 100);
  // Popularity comes from how good the match was, not from how easily you won it
  const stars = Math.max(1, Math.min(5, metrics.stars ?? 3));
  let popularityGain = 3 + stars * 6;
  if (match.isFanChallenge) {
    popularityGain += 10;
    gs.pushNews(`DEFENDED WRESTLING! Crushed the loudmouth street fan (+10 Bonus Popularity)!`);
  }
  if (!metrics.cheatedInMatch && gs.data.ruleBreakerLevel === 0) {
    popularityGain += 3;
  }
  if (gs.data.activeManagerId === 'glamour_gus') {
    popularityGain = Math.round(popularityGain * 1.5);
  } else if (gs.data.activeManagerId === 'eddie_vane') {
    popularityGain = Math.max(1, popularityGain - 6);
  }
  gs.data.popularity += popularityGain;

  const ratingLabel = ['DUD', 'SOLID BOUT', 'CROWD PLEASER', 'SHOWSTEALER!', '5-STAR CLASSIC!!'][stars - 1];

  const unlockedTitleShots = gs.checkPopularityTitleShots();

  const participated = new Set(participatedList);
  const isMultiMan =
    match.format === 'tag' ||
    match.format === 'trios' ||
    match.format === 'survivor' ||
    match.format === 'handicap_2v3';
  const levelUps: string[] = [];

  // Pairwise Team Chemistry grows between all participating teammates!
  if (participatedList.length >= 2) {
    recordSharedVictory(gs.data, participatedList, isMultiMan);
  }

  // Strict promise & revenge pact evaluation (target wrestler MUST have participated!)
  const promiseRes = evaluatePromisesAfterMatch(gs.data, match, true, {
    participatedIds: participatedList,
    koPlayerIds: metrics.koPlayerIds ?? [],
    pinSavedIds: metrics.pinSavedIds ?? [],
    freedJailIds: riotFreedIds,
  });
  for (const msg of promiseRes.fulfilledLogs) {
    levelUps.push(msg);
    gs.pushNews(msg);
  }
  for (const msg of promiseRes.voidedLogs) {
    levelUps.push(msg);
    gs.pushNews(msg);
  }
  for (const msg of promiseRes.brokenLogs) {
    levelUps.push(msg);
    gs.pushNews(msg);
  }
  if (promiseRes.triggeredBetrayerId && !gs.data.pendingDoubleCrossId) {
    gs.data.pendingDoubleCrossId = promiseRes.triggeredBetrayerId;
    gs.data.pendingBetrayalReason = promiseRes.betrayalReason;
  }

  if (match.recruitOnWinId && !gs.data.rosterIds.includes(match.recruitOnWinId)) {
    const recTpl = WRESTLER_TEMPLATES[match.recruitOnWinId];
    if (gs.recruitWrestlerWithCondition(match.recruitOnWinId, { initialLoyalty: 72 })) {
      levelUps.push(`IMPRESSED! ${recTpl?.name ?? 'Wrestler'} JOINED YOUR STABLE FOR FREE!`);
      gs.pushNews(
        `NEW RECRUIT! ${recTpl?.name ?? 'Wrestler'} was impressed in the ring and joined ${gs.data.stableName}!`
      );
    }
  }

  for (let idx = 0; idx < gs.data.rosterIds.length; idx++) {
    const id = gs.data.rosterIds[idx];
    const w = gs.data.wrestlers[id];
    const tpl = WRESTLER_TEMPLATES[id];
    if (!w || !tpl) continue;

    // Imprisoned wrestlers cannot participate or earn match XP
    if (gs.isWrestlerJailed(id)) continue;

    if (participated.has(id)) {
      w.wins += 1;
      w.popularity += Math.max(2, Math.round(popularityGain * 0.4));
    }

    const loyaltyGain = (participated.has(id) ? 12 : 5) + (isMultiMan && participated.has(id) ? 6 : 0);
    w.loyalty = Math.min(100, w.loyalty + loyaltyGain);

    if (grantWrestlerXp(w, match.rewardXp)) {
      levelUps.push(`${tpl.name} reached LV ${w.level}!`);
    }
    w.hp = w.maxHp;
    w.sta = w.maxSta;
  }

  syncLegacyTitleFlags(gs.data);
  gs.simulateOverworldRivalClash();
  void gs.saveNow();

  return {
    levelUps,
    cashEarned,
    xpEarned: match.rewardXp,
    popSummary: {
      popularityGain,
      turnToMoveRatio: Math.round(ratio * 100) / 100,
      decisivenessScore: decisiveness,
      ratingLabel,
      stars,
      unlockedTitleShots,
      championBonusCash,
      managerNote,
      ruleBreakerPenaltyPct,
    },
  };
}

export function applyMatchDefeat(
  gs: ResultsState,
  match: MatchDef,
  opts: { byDisqualification?: boolean; byCountout?: boolean } = {}
): DefeatStakesSummary {
  gs.data.losses += 1;
  gs.data.totalWorldMatches = (gs.data.totalWorldMatches ?? 0) + 1;
  gs.data.playerRankPoints = Math.max(700, gs.data.playerRankPoints - 45);
  const popPenalty = match.isFanChallenge ? 12 : 5;
  gs.data.popularity = Math.max(0, gs.data.popularity - popPenalty);
  if (match.isFanChallenge) {
    gs.pushNews(`HUMILIATION!! Lost a Street Fight to a fan (-12 Popularity)!`);
  }

  const cashLost = gs.data.cash > 0 ? Math.min(gs.data.cash, Math.max(25, Math.round(gs.data.cash * 0.25))) : 0;
  gs.data.cash = Math.max(0, gs.data.cash - cashLost);

  if (match.isGauntlet && !match.isRoyal) {
    gs.data.battleRoyalAvailable = false;
  }

  // Record losses on player's active participants & wins on rivals
  const leadW = gs.data.wrestlers[gs.data.rosterIds[0]];
  if (leadW) leadW.losses += 1;
  for (const r of match.rivals) {
    const rw = gs.data.wrestlers[r.id];
    if (rw) {
      rw.wins += 1;
      grantWrestlerXp(rw, Math.round(match.rewardXp * 0.65));
    }
  }

  // If this was a Championship Defense and the player lost, transfer physical belt to winning rivals!
  if (
    match.isChampionship &&
    match.titleTier &&
    gs.data.titles[match.titleTier] &&
    !opts.byDisqualification &&
    !opts.byCountout
  ) {
    const newHolders = match.rivals.map((r) => r.id);
    awardChampionship(
      gs.data,
      match.titleTier,
      newHolders,
      match.rivalStableName ?? 'Rival Champions',
      match.venueName,
      'Title Defense Loss'
    );
    gs.pushNews(`TITLE LOST! ${match.rivalStableName ?? 'Rivals'} captured the ${match.titleTier.toUpperCase()} BELT!`);
  }

  // Lower loyalty of non-captain stablemates on defeat
  applyDefeatLoyaltyLoss(gs.data);

  // Tick promises strictly on defeat
  const promiseRes = evaluatePromisesAfterMatch(gs.data, match, false);
  for (const msg of promiseRes.voidedLogs) {
    gs.pushNews(msg);
  }
  for (const msg of promiseRes.brokenLogs) {
    gs.pushNews(msg);
  }
  if (promiseRes.triggeredBetrayerId && !gs.data.pendingDoubleCrossId) {
    gs.data.pendingDoubleCrossId = promiseRes.triggeredBetrayerId;
    gs.data.pendingBetrayalReason = promiseRes.betrayalReason;
  }

  let departedWrestlerName: string | null = null;
  let newRivalStableName: string | null = null;
  const poachedNames: string[] = [];
  let wantedAdded = 0;
  let jailedStablemateName: string | null = null;

  if (match.isJailbreakRiot || match.areaMatchType === 'vault_heist') {
    wantedAdded = match.isJailbreakRiot ? 2 : 1;
    gs.data.wantedLevel = Math.min(5, gs.data.wantedLevel + wantedAdded);
    gs.imprisonPlayer(
      match.areaMatchType === 'vault_heist' ? 'Busted during Bank Vault Heist' : 'Crushed in Jailbreak Riot'
    );
    gs.data.popularity = Math.max(0, gs.data.popularity - 10);

    const freeAllies = gs.data.rosterIds
      .slice(1)
      .filter((id) => !gs.isWrestlerJailed(id) && id !== gs.data.pendingDoubleCrossId);
    if (freeAllies.length > 0) {
      const pinchedId = freeAllies[Math.floor(Math.random() * freeAllies.length)];
      imprisonWrestler(gs.data, pinchedId, 'Arrested alongside captain');
      jailedStablemateName = WRESTLER_TEMPLATES[pinchedId]?.name ?? 'A stablemate';
    }
    gs.pushNews(
      `ARRESTED!! Thrown in Lockdown (+${wantedAdded} Wanted Heat, -10 POP)${
        jailedStablemateName ? ` & ${jailedStablemateName} was locked in a cell!` : '!'
      }`
    );
  }

  if (match.isDoubleCross && match.turncoatId) {
    gs.data.pendingDoubleCrossId = null;
    gs.data.pendingBetrayalReason = null;
    // Persistent betrayal: defectors keep ALL progression, equipment, injuries & belts,
    // and form a real competing rival stable based on relationships & loyalty!
    const betrayal = resolveBetrayalDefeat(gs.data, match.turncoatId);
    departedWrestlerName = betrayal.turncoatName;
    poachedNames.push(...betrayal.defectorNames);
    newRivalStableName = betrayal.newStableName;
    gs.pushNews(
      `BETRAYAL!! ${betrayal.turncoatName}${
        poachedNames.length > 0 ? ` & ${poachedNames.join(', ')}` : ''
      } formed competing stable ${betrayal.newStableName}!`
    );
  } else if (!match.isJailbreakRiot && match.areaMatchType !== 'vault_heist' && gs.data.rosterIds.length > 1) {
    const lowLoyalty = gs.data.rosterIds
      .slice(1)
      .map((id) => gs.data.wrestlers[id])
      .filter((w): w is WrestlerState => Boolean(w) && !gs.isWrestlerJailed(w.id) && w.loyalty < 45);

    if (!gs.data.pendingDoubleCrossId && lowLoyalty.length > 0) {
      const suspect = lowLoyalty[Math.floor(Math.random() * lowLoyalty.length)];
      const dcChance = Math.min(0.85, (50 - suspect.loyalty) / 55);
      if (Math.random() < dcChance) {
        gs.data.pendingDoubleCrossId = suspect.id;
        gs.data.pendingBetrayalReason = `Low loyalty boiled over after the loss!`;
        const tpl = WRESTLER_TEMPLATES[suspect.id];
        gs.pushNews(`DOUBLE-CROSS!! ${tpl?.name ?? 'A teammate'} turned on you and demands a match!`);
      }
    }

    // Normal desertion on defeat: NEVER delete wrestler — move to free agency with full progression intact!
    if (!gs.data.pendingDoubleCrossId && lowLoyalty.length > 0 && Math.random() < 0.25) {
      const quitter = lowLoyalty[Math.floor(Math.random() * lowLoyalty.length)];
      const tpl = WRESTLER_TEMPLATES[quitter.id];
      gs.dismissWrestler(quitter.id, `Walked out after losing to ${match.name}`, { byPlayer: false });
      departedWrestlerName = tpl?.name ?? 'A teammate';
    }
  }

  if (match.rivalStableId) {
    const rs = gs.data.rivalStables.find((s) => s.id === match.rivalStableId);
    if (rs) {
      rs.wins += 1;
      rs.rankPoints += 45;
    }
  }

  gs.healAllFull();
  syncLegacyTitleFlags(gs.data);
  gs.simulateOverworldRivalClash();
  void gs.saveNow();
  return {
    cashLost,
    departedWrestlerName,
    poachedNames,
    newRivalStableName,
    wantedAdded,
    jailedStablemateName,
  };
}

export function getNextObjectiveText(gs: ResultsState): string {
  if (gs.data.inJail) {
    return 'Pay bail or start a riot to get out';
  }
  if (gs.data.jailedRosterIds.length > 0) {
    const locked = gs.data.jailedRosterIds;
    const first = WRESTLER_TEMPLATES[locked[0]]?.name ?? 'Stablemate';
    return `Get ${locked.length > 1 ? `${locked.length} stablemates` : first} out of JAIL`;
  }
  // Highlight urgent Revenge Pacts first so the player never forgets!
  for (let i = 1; i < gs.data.rosterIds.length; i++) {
    const w = gs.data.wrestlers[gs.data.rosterIds[i]];
    if (w?.revengePact) {
      return `Beat ${w.revengePact.targetStableName} (${w.revengePact.matchesLeft} matches left)`;
    }
  }
  if (gs.data.battleRoyalAvailable) {
    return '20-Man Gauntlet is open at the ring!';
  }
  const heldCount = (['singles', 'tag', 'trios'] as TitleTier[]).filter((t) => gs.data.titles[t]).length;
  if (heldCount === 3) {
    return 'Defend your three belts';
  }
  const nextShot = (['singles', 'tag', 'trios'] as TitleTier[]).find((t) => gs.data.titleShots[t]);
  if (nextShot) {
    return `${nextShot.toUpperCase()} title shot ready: tap MATCHES`;
  }
  if (gs.data.rosterIds.length < 2) {
    return 'Walk up to a wrestler, talk, recruit him';
  }
  return 'Win matches to earn a title shot';
}

export function getScore(gs: ResultsState): number {
  const belts = (['singles', 'tag', 'trios'] as TitleTier[]).filter((t) => gs.data.titles[t]).length;
  return (
    gs.data.wins * 500 +
    gs.data.trainingCount * 50 +
    gs.data.popularity * 15 +
    gs.data.rosterIds.length * 250 +
    belts * 1500
  );
}
