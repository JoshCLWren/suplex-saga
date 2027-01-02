import { roadCard, winRoadBooking } from '../roadDebut';
// What a won match pays: cash, experience, titles, promises and news.
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { simulateGymRound } from '../world/gymRivals';
import { gymLadder } from '../gymLadder';
import { cleanWinBonus, victoryPurse } from '../matchPurse';
import type { MatchDef } from '../../types';
import { awardChampionship, syncLegacyTitleFlags } from '../championships';
import { startManhunt } from '../manhunt';
import { recordOverworldAssist, recordSharedVictory } from '../relationships';
import {
  evaluatePromisesAfterMatch,
  grantWrestlerXp,
  imprisonWrestler,
  releaseWrestlerFromJail,
  resolveBetrayalVictory,
} from '../worldSimulation';
import { pickDojoScouts, type MatchPopularitySummary } from './defaults';
import type { ResultsState } from './results';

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
  gymChapterCompleted?: boolean;
} {
  const gymWasComplete = gs.data.gym && gymLadder(gs.data).complete;
  gs.data.wins += 1;
  gs.data.totalWorldMatches = (gs.data.totalWorldMatches ?? 0) + 1;

  const bonusElimCash = match.isGauntlet ? (metrics.eliminations ?? 0) * 15 : 0;
  const { cashEarned, championBonusCash, ruleBreakerPenaltyPct } = victoryPurse(
    gs.data,
    match.rewardCash,
    gs.getRuleBreakerPayoutMultiplier(),
    bonusElimCash
  );

  if (!metrics.cheatedInMatch) {
    gs.adjustMorality(4);
    gs.recordGoalProgress('win_clean', 1);
  }
  if (match.isHardcore || match.isSteelCage || match.areaMatchType) {
    gs.recordGoalProgress('win_hardcore', 1);
  }

  let managerNote: string | undefined;
  if (gs.data.activeManagerId === 'eddie_vane') {
    managerNote = 'Eddie Vane: +35% Cash, -6 Popularity';
  } else if (gs.data.activeManagerId === 'glamour_gus') {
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
      if (gs.data.gym) {
        const defeated = gs.data.gymDefeatedStableIds ?? (gs.data.gymDefeatedStableIds = []);
        if (!defeated.includes(rs.id)) defeated.push(rs.id);
      }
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
  } else if (!gs.data.gym && !gs.data.battleRoyalAvailable && Math.random() < 0.28) {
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
    startManhunt(gs.data);
    gs.pushNews('THE COPS ARE AFTER YOU! Get back to your gym.');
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
  popularityGain += cleanWinBonus(gs.data.ruleBreakerLevel, Boolean(metrics.cheatedInMatch));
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

  const gymChapterCompleted = Boolean(gs.data.gym && !gymWasComplete && gymLadder(gs.data).complete);
  if (gymChapterCompleted) gs.pushNews('CHAPTER 1 COMPLETE! You are the Gym Champion.');
  if (gymWasComplete && match.roadDebut && winRoadBooking(gs.data, match.rivalStableId)) {
    const card = roadCard(gs.data)!;
    gs.pushNews(
      card.next
        ? 'Road card: ' + card.wins + '/' + card.fixtures.length + ' bouts won at ' + match.venueName + '!'
        : 'CHAPTER 2 COMPLETE! You won the hall card.'
    );
  }
  syncLegacyTitleFlags(gs.data);
  if (gs.data.gym) simulateGymRound(gs.data, match);
  else gs.simulateOverworldRivalClash();
  void gs.saveNow();

  return {
    ...(gymChapterCompleted ? { gymChapterCompleted } : {}),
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
