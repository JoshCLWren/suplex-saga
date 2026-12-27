// What rival stables get up to on their own: their matches and their quarrels.
import { WEAPON_CATALOG, WRESTLER_TEMPLATES } from '../../data/roster';
import { getStyleEffectiveness } from '../../data/styles';
import type { RivalStable, SaveData, TitleTier, WrestlerState } from '../../types';
import { awardChampionship, syncLegacyTitleFlags } from '../championships';
import { simulatedInjury } from '../injuries';
import { getRelationshipReadonly, getTeamChemistryTier, recordConflict, recordSharedVictory } from '../relationships';
import { adjustWrestlerMorality, grantWrestlerXp } from './character';
import { imprisonWrestler } from './jail';

/**
 * Lightweight, rule-consistent wrestling simulation between two rival stables.
 * Replaces the old ranking-point coin flip with actual wrestler attributes, styles,
 * injuries, chemistry, manager modifiers, weapons, cheating, and persistent consequences.
 */
export function simulateRivalStableMatch(data: SaveData): {
  headline: string;
  winnerStableId: string;
  loserStableId: string;
  winnerParticipantIds: string[];
  loserParticipantIds: string[];
  titleChanged?: TitleTier;
  injuredWrestlerId?: string;
  jailedWrestlerId?: string;
} | null {
  const activeStables = data.rivalStables.filter(
    (s) => s.memberIds.filter((id) => !data.wrestlers[id]?.criminalRecord?.inJail).length > 0
  );
  if (activeStables.length < 2) return null;

  const idxA = Math.floor(Math.random() * activeStables.length);
  let idxB = Math.floor(Math.random() * activeStables.length);
  if (idxB === idxA) idxB = (idxA + 1) % activeStables.length;

  const stableA = activeStables[idxA];
  const stableB = activeStables[idxB];

  const availA = stableA.memberIds.filter((id) => !data.wrestlers[id]?.criminalRecord?.inJail);
  const availB = stableB.memberIds.filter((id) => !data.wrestlers[id]?.criminalRecord?.inJail);
  const maxSlots = Math.min(3, availA.length, availB.length);
  const slotCount = maxSlots >= 3 && Math.random() < 0.25 ? 3 : maxSlots >= 2 && Math.random() < 0.5 ? 2 : 1;
  const isHardcore = Math.random() < 0.22;

  const teamA = availA.slice(0, slotCount);
  const teamB = availB.slice(0, slotCount);

  const computeTeamPower = (
    teamIds: string[],
    oppIds: string[],
    stable: RivalStable
  ): { score: number; cheated: boolean; cheaterId: string | null } => {
    let total = 0;
    let cheated = false;
    let cheaterId: string | null = null;

    for (const id of teamIds) {
      const w = data.wrestlers[id];
      const tpl = WRESTLER_TEMPLATES[id];
      if (!w || !tpl) continue;

      let unitPower =
        w.level * 12 + w.strike * 1.15 + w.grapple * 1.2 + w.def * 0.9 + w.spd * 0.7 + w.maxHp * 0.14 + w.maxSta * 0.15;

      // Injury penalties
      if (w.neckInjury) unitPower *= 0.78;
      if (w.injuries.length > 0) unitPower *= Math.max(0.7, 1 - w.injuries.length * 0.1);

      // Loyalty morale modifier
      unitPower *= 0.88 + (w.loyalty / 100) * 0.22;

      // Style effectiveness average vs opponents
      let styleSum = 0;
      for (const oppId of oppIds) {
        const oppTpl = WRESTLER_TEMPLATES[oppId];
        const eff = getStyleEffectiveness(tpl.styles, oppTpl?.styles ?? ['Strong Style']);
        styleSum += eff.multiplier;
      }
      const avgStyle = oppIds.length > 0 ? styleSum / oppIds.length : 1;
      unitPower *= 0.8 + Math.min(1.8, avgStyle) * 0.25;

      // Equipped weapon / hardcore stipulation bonus
      if (w.equippedWeaponId && WEAPON_CATALOG[w.equippedWeaponId]) {
        const wpn = WEAPON_CATALOG[w.equippedWeaponId];
        unitPower += (isHardcore ? 14 : 6) + wpn.brutality * 1.5;
      }

      // Cheating tendency from individual heelMeter & ruleBreakerLevel
      const cheatProb = Math.min(0.45, w.heelMeter / 220 + w.ruleBreakerLevel * 0.04);
      if (Math.random() < cheatProb) {
        cheated = true;
        cheaterId = id;
        const caughtChance = isHardcore ? 0 : stable.managerId === 'viper_vance' ? 0.26 : 0.14;
        if (Math.random() < caughtChance) {
          unitPower *= 0.65; // Caught cheating penalty
        } else {
          unitPower *= 1.16; // Dirty advantage
        }
      }

      total += unitPower;
    }

    // Pairwise Team Chemistry bonus
    if (teamIds.length >= 2) {
      let chemTotal = 0;
      let pairs = 0;
      for (let i = 0; i < teamIds.length; i++) {
        for (let j = i + 1; j < teamIds.length; j++) {
          const rel = getRelationshipReadonly(data, teamIds[i], teamIds[j]);
          const tier = getTeamChemistryTier(rel?.chemistry ?? 0).tier;
          chemTotal += tier * 10 + (rel?.chemistry ?? 0) * 0.15;
          pairs++;
        }
      }
      if (pairs > 0) total += chemTotal / pairs;
    }

    // Manager bonuses & drawbacks
    if (stable.managerId === 'coach_kowal')
      total += 10; // extra strike/grapple, slight stamina hit
    else if (stable.managerId === 'viper_vance' && cheated) total += 14;
    else if (stable.managerId === 'eddie_vane') total += 6;

    // Slight combat variance
    total *= 0.88 + Math.random() * 0.24;
    return { score: total, cheated, cheaterId };
  };

  const resA = computeTeamPower(teamA, teamB, stableA);
  const resB = computeTeamPower(teamB, teamA, stableB);
  const aWins = resA.score >= resB.score;

  const winner = aWins ? stableA : stableB;
  const loser = aWins ? stableB : stableA;
  const winIds = aWins ? teamA : teamB;
  const loseIds = aWins ? teamB : teamA;
  const winCheat = aWins ? resA : resB;

  data.totalWorldMatches = (data.totalWorldMatches ?? 0) + 1;

  // Rank & record updates
  const delta = 26 + Math.floor(Math.random() * 18);
  winner.rankPoints += delta;
  winner.wins += 1;
  loser.rankPoints = Math.max(700, loser.rankPoints - Math.round(delta * 0.72));
  loser.losses += 1;

  // Individual XP, records, morality, loyalty, relationships
  const xpAward = slotCount === 3 ? 65 : slotCount === 2 ? 52 : 42;
  for (const wid of winIds) {
    const w = data.wrestlers[wid];
    if (!w) continue;
    w.wins += 1;
    w.injuries = [];
    w.popularity += 3;
    w.loyalty = Math.min(100, w.loyalty + 5);
    grantWrestlerXp(w, xpAward);
    if (winCheat.cheated && winCheat.cheaterId === wid) {
      w.ruleBreakerXp += 1;
      w.ruleBreakerLevel = Math.min(5, Math.floor(w.ruleBreakerXp / 2));
      adjustWrestlerMorality(data, wid, 0, 5);
    } else {
      adjustWrestlerMorality(data, wid, 3, 0);
    }
  }
  if (winIds.length >= 2) {
    recordSharedVictory(data, winIds, true);
  }

  let injuredWrestlerId: string | undefined;
  let jailedWrestlerId: string | undefined;

  for (const lid of loseIds) {
    const w = data.wrestlers[lid];
    if (!w) continue;
    w.losses += 1;
    w.loyalty = Math.max(0, w.loyalty - 8);
    grantWrestlerXp(w, Math.round(xpAward * 0.45));

    // Real injury chance (higher in Hardcore matches)
    if (simulatedInjury(w, isHardcore ? 0.28 : 0.1)) injuredWrestlerId = lid;
  }

  // Cross-team rivalry development
  if (winIds[0] && loseIds[0]) {
    recordConflict(data, winIds[0], loseIds[0], 10, `Clashed in ${winner.name} vs ${loser.name}`);
  }

  // Physical Championship transfer if a belt holder participated on the losing side!
  let titleChanged: TitleTier | undefined;
  const matchingTier: TitleTier = slotCount === 1 ? 'singles' : slotCount === 2 ? 'tag' : 'trios';
  const belt = data.championships?.[matchingTier];
  if (belt && belt.holderIds.some((hid) => loseIds.includes(hid))) {
    awardChampionship(
      data,
      matchingTier,
      winIds,
      winner.name,
      belt.venueName,
      isHardcore ? 'Hardcore Pinfall' : 'Pinfall Victory'
    );
    titleChanged = matchingTier;
  }

  // Occasional arrest for hardcore/cheating rival wrestler
  if (isHardcore && winCheat.cheaterId && Math.random() < 0.2) {
    imprisonWrestler(data, winCheat.cheaterId, `Post-match assault during ${winner.name} vs ${loser.name}`);
    jailedWrestlerId = winCheat.cheaterId;
  }

  // Rival stable internal drama: defection, leadership change, or approaching player!
  processRivalStableDrama(data, loser);

  const fmtLabel = slotCount === 3 ? '3v3' : slotCount === 2 ? '2v2' : '1v1';
  const winLeadName = WRESTLER_TEMPLATES[winIds[0]]?.name ?? winner.name;
  const loseLeadName = WRESTLER_TEMPLATES[loseIds[0]]?.name ?? loser.name;

  let headline = `${fmtLabel}${isHardcore ? ' HARDCORE' : ''}: ${winner.name} (${winLeadName}) defeated ${loser.name} (${loseLeadName})!`;
  if (titleChanged) {
    headline = `TITLE CHANGE! ${winLeadName} (${winner.name}) captured the ${titleChanged.toUpperCase()} BELT from ${loseLeadName}!`;
  } else if (jailedWrestlerId) {
    const jName = WRESTLER_TEMPLATES[jailedWrestlerId]?.name ?? 'Wrestler';
    headline = `ARREST! ${jName} (${winner.name}) was jailed after a brutal assault on ${loseLeadName}!`;
  } else if (injuredWrestlerId) {
    const iName = WRESTLER_TEMPLATES[injuredWrestlerId]?.name ?? 'Wrestler';
    headline = `INJURY! ${iName} (${loser.name}) suffered an injury in their loss to ${winner.name}!`;
  }

  // Dissolve any empty rival stable
  data.rivalStables = data.rivalStables.filter((s) => s.memberIds.length > 0);
  syncLegacyTitleFlags(data);

  return {
    headline,
    winnerStableId: winner.id,
    loserStableId: loser.id,
    winnerParticipantIds: winIds,
    loserParticipantIds: loseIds,
    titleChanged,
    injuredWrestlerId,
    jailedWrestlerId,
  };
}

function processRivalStableDrama(data: SaveData, stable: RivalStable): void {
  if (stable.memberIds.length === 0) return;

  // Find disgruntled low-loyalty member
  const disgruntled = stable.memberIds
    .map((id) => data.wrestlers[id])
    .filter((w): w is WrestlerState => Boolean(w) && !w.criminalRecord.inJail && w.loyalty < 35);

  if (disgruntled.length === 0) return;
  const rebel = disgruntled[0];
  const rebelName = WRESTLER_TEMPLATES[rebel.id]?.name ?? rebel.id;

  // 1. Leadership coup if rebel has higher level than stable leader
  const leaderId = stable.memberIds[0];
  const leader = data.wrestlers[leaderId];
  if (rebel.id !== leaderId && leader && rebel.level > leader.level && Math.random() < 0.4) {
    stable.memberIds = [rebel.id, ...stable.memberIds.filter((id) => id !== rebel.id)];
    rebel.loyalty = 80;
    recordConflict(data, rebel.id, leaderId, 25, `Seized leadership of ${stable.name}`);
    data.recentNews = [
      `COUP IN ${stable.name}! ${rebelName} ousted ${WRESTLER_TEMPLATES[leaderId]?.name ?? 'leader'} to lead the stable!`,
      ...data.recentNews,
    ].slice(0, 6);
    return;
  }

  // 2. Defection / approaching player to join!
  if (Math.random() < 0.35) {
    stable.memberIds = stable.memberIds.filter((id) => id !== rebel.id);
    rebel.stableId = null;
    rebel.loyalty = 50;
    if (data.rosterIds.length < (data.maxRosterSize || 4) && !data.disgruntledApproachId) {
      data.disgruntledApproachId = rebel.id;
      data.recentNews = [
        `DEFECTION! ${rebelName} walked out on ${stable.name} and wants to talk to ${data.stableName}!`,
        ...data.recentNews,
      ].slice(0, 6);
    }
  }
}
