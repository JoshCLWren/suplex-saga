// What a lost match costs.
import { WRESTLER_TEMPLATES } from '../../data/roster';
import type { MatchDef, WrestlerState } from '../../types';
import { awardChampionship, syncLegacyTitleFlags } from '../championships';
import {
  applyDefeatLoyaltyLoss,
  evaluatePromisesAfterMatch,
  grantWrestlerXp,
  imprisonWrestler,
  resolveBetrayalDefeat,
} from '../worldSimulation';
import { type DefeatStakesSummary } from './defaults';
import type { ResultsState } from './results';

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
