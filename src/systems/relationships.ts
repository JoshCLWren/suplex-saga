import { WRESTLER_TEMPLATES } from '../data/roster';
import type { PairRelationship, SaveData, TeamMoveDef, WrestlingStyle } from '../types';

export function getPairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}__${idB}` : `${idB}__${idA}`;
}

export function getOrCreateRelationship(
  data: SaveData,
  idA: string,
  idB: string
): PairRelationship {
  if (!data.relationships) data.relationships = {};
  const key = getPairKey(idA, idB);
  const existing = data.relationships[key];
  if (existing) return existing;
  const [first, second] = idA < idB ? [idA, idB] : [idB, idA];
  const created: PairRelationship = {
    idA: first,
    idB: second,
    affinity: 0,
    chemistry: 0,
    matchesWonTogether: 0,
    trainingSessionsTogether: 0,
    savesAndDefenses: 0,
    overworldAssists: 0,
    promisesKept: 0,
    betrayals: 0,
    conflicts: 0,
    grudgeLevel: 0,
  };
  data.relationships[key] = created;
  return created;
}

export function getRelationshipReadonly(
  data: SaveData,
  idA: string,
  idB: string
): PairRelationship | null {
  if (!data.relationships || idA === idB) return null;
  return data.relationships[getPairKey(idA, idB)] ?? null;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function recordSharedVictory(
  data: SaveData,
  participantIds: string[],
  isMultiMan = false
): void {
  const unique = Array.from(new Set(participantIds));
  for (let i = 0; i < unique.length; i++) {
    for (let j = i + 1; j < unique.length; j++) {
      const rel = getOrCreateRelationship(data, unique[i], unique[j]);
      rel.matchesWonTogether += 1;
      const chemGain = isMultiMan ? 12 : 8;
      const affGain = isMultiMan ? 8 : 5;
      rel.chemistry = clamp(rel.chemistry + chemGain, 0, 100);
      rel.affinity = clamp(rel.affinity + affGain, -100, 100);
      rel.grudgeLevel = clamp(rel.grudgeLevel - 4, 0, 100);
      rel.lastNote = `Won a match together (+${chemGain} Chem)`;
    }
  }
}

export function recordSharedTraining(
  data: SaveData,
  traineeId: string,
  spotterId: string,
  success: boolean
): { chemistryGain: number; affinityGain: number } {
  if (!traineeId || !spotterId || traineeId === spotterId) {
    return { chemistryGain: 0, affinityGain: 0 };
  }
  const rel = getOrCreateRelationship(data, traineeId, spotterId);
  rel.trainingSessionsTogether += 1;
  const chemistryGain = success ? 7 : 3;
  const affinityGain = success ? 6 : 2;
  rel.chemistry = clamp(rel.chemistry + chemistryGain, 0, 100);
  rel.affinity = clamp(rel.affinity + affinityGain, -100, 100);
  rel.grudgeLevel = clamp(rel.grudgeLevel - 3, 0, 100);
  rel.lastNote = `Trained together (+${chemistryGain} Chem, +${affinityGain} Affinity)`;
  return { chemistryGain, affinityGain };
}

export function recordPinSaveOrDefense(
  data: SaveData,
  saverId: string,
  savedId: string,
  note = 'Saved teammate from defeat'
): void {
  if (!saverId || !savedId || saverId === savedId) return;
  const rel = getOrCreateRelationship(data, saverId, savedId);
  rel.savesAndDefenses += 1;
  rel.chemistry = clamp(rel.chemistry + 9, 0, 100);
  rel.affinity = clamp(rel.affinity + 10, -100, 100);
  rel.grudgeLevel = clamp(rel.grudgeLevel - 6, 0, 100);
  rel.lastNote = note;
}

export function applyPinSave(
  data: SaveData,
  saver: { templateId: string; name: string; sta: number },
  pinned: { templateId: string; name: string }
): boolean {
  if (!saver || !pinned || saver.templateId === pinned.templateId) return false;
  saver.sta = Math.max(0, saver.sta - 15);
  recordPinSaveOrDefense(
    data,
    saver.templateId,
    pinned.templateId,
    `${saver.name} broke up a pin to save ${pinned.name}`
  );
  return true;
}

export function recordOverworldAssist(
  data: SaveData,
  allyId: string,
  helpedId: string,
  note = 'Defended ally in overworld brawl'
): void {
  if (!allyId || !helpedId || allyId === helpedId) return;
  const rel = getOrCreateRelationship(data, allyId, helpedId);
  rel.overworldAssists += 1;
  rel.chemistry = clamp(rel.chemistry + 5, 0, 100);
  rel.affinity = clamp(rel.affinity + 7, -100, 100);
  rel.lastNote = note;
}

export function recordPromiseKept(
  data: SaveData,
  leaderId: string,
  requesterId: string,
  note = 'Kept a binding promise'
): void {
  if (!leaderId || !requesterId || leaderId === requesterId) return;
  const rel = getOrCreateRelationship(data, leaderId, requesterId);
  rel.promisesKept += 1;
  rel.affinity = clamp(rel.affinity + 22, -100, 100);
  rel.chemistry = clamp(rel.chemistry + 10, 0, 100);
  rel.grudgeLevel = clamp(rel.grudgeLevel - 15, 0, 100);
  rel.lastNote = note;
}

export function recordPromiseBroken(
  data: SaveData,
  leaderId: string,
  requesterId: string,
  note = 'Broke a promise'
): void {
  if (!leaderId || !requesterId || leaderId === requesterId) return;
  const rel = getOrCreateRelationship(data, leaderId, requesterId);
  rel.conflicts += 1;
  rel.affinity = clamp(rel.affinity - 35, -100, 100);
  rel.chemistry = clamp(rel.chemistry - 18, 0, 100);
  rel.grudgeLevel = clamp(rel.grudgeLevel + 40, 0, 100);
  rel.lastNote = note;
}

export function recordBetrayal(
  data: SaveData,
  betrayerId: string,
  victimId: string,
  note = 'Betrayed former teammate'
): void {
  if (!betrayerId || !victimId || betrayerId === victimId) return;
  const rel = getOrCreateRelationship(data, betrayerId, victimId);
  rel.betrayals += 1;
  rel.conflicts += 1;
  rel.affinity = clamp(rel.affinity - 55, -100, 100);
  rel.chemistry = clamp(rel.chemistry - 30, 0, 100);
  rel.grudgeLevel = clamp(rel.grudgeLevel + 65, 0, 100);
  rel.lastNote = note;

  // Record mutual rivalry on both wrestler records
  const wA = data.wrestlers[betrayerId];
  const wB = data.wrestlers[victimId];
  if (wA && !wA.rivalIds.includes(victimId)) wA.rivalIds.push(victimId);
  if (wB && !wB.rivalIds.includes(betrayerId)) wB.rivalIds.push(betrayerId);
}

export function recordConflict(
  data: SaveData,
  idA: string,
  idB: string,
  severity = 15,
  note = 'Clashed in a heated brawl'
): void {
  if (!idA || !idB || idA === idB) return;
  const rel = getOrCreateRelationship(data, idA, idB);
  rel.conflicts += 1;
  rel.affinity = clamp(rel.affinity - severity, -100, 100);
  rel.chemistry = clamp(rel.chemistry - Math.round(severity * 0.4), 0, 100);
  rel.grudgeLevel = clamp(rel.grudgeLevel + Math.round(severity * 1.1), 0, 100);
  rel.lastNote = note;

  if (rel.grudgeLevel >= 40) {
    const wA = data.wrestlers[idA];
    const wB = data.wrestlers[idB];
    if (wA && !wA.rivalIds.includes(idB)) wA.rivalIds.push(idB);
    if (wB && !wB.rivalIds.includes(idA)) wB.rivalIds.push(idA);
  }
}

export function getTeamChemistryTier(chemistry: number): {
  tier: 0 | 1 | 2 | 3;
  label: string;
  color: string;
  nextThreshold: number | null;
} {
  if (chemistry >= 75) {
    return { tier: 3, label: 'LEGENDARY DUO', color: '#ffd447', nextThreshold: null };
  }
  if (chemistry >= 45) {
    return { tier: 2, label: 'SYNCED PARTNERS', color: '#38d9ff', nextThreshold: 75 };
  }
  if (chemistry >= 20) {
    return { tier: 1, label: 'TAG SYNERGY', color: '#2ed573', nextThreshold: 45 };
  }
  return { tier: 0, label: 'UNTESTED PAIR', color: '#94a3b8', nextThreshold: 20 };
}

function hasAnyStyle(styles: WrestlingStyle[], targets: WrestlingStyle[]): boolean {
  return styles.some((s) => targets.includes(s));
}

/**
 * Generates style- and build-aware cooperative moves for two specific wrestlers.
 * Different style pairings unlock genuinely different combinations and finishers.
 */
export function getStylePairTeamMoves(idA: string, idB: string): TeamMoveDef[] {
  const tplA = WRESTLER_TEMPLATES[idA];
  const tplB = WRESTLER_TEMPLATES[idB];
  const stylesA = tplA?.styles ?? ['Strong Style'];
  const stylesB = tplB?.styles ?? ['Strong Style'];
  const buildA = tplA?.appearance.build ?? 'average';
  const buildB = tplB?.appearance.build ?? 'average';

  const hasPowerOrGiant =
    hasAnyStyle(stylesA, ['Powerhouse', 'Giant']) ||
    hasAnyStyle(stylesB, ['Powerhouse', 'Giant']) ||
    buildA === 'heavyweight' ||
    buildA === 'giant' ||
    buildB === 'heavyweight' ||
    buildB === 'giant';
  const hasHighFlyer =
    hasAnyStyle(stylesA, ['High Flyer']) || hasAnyStyle(stylesB, ['High Flyer']);
  const bothSubmission =
    hasAnyStyle(stylesA, ['Submission', 'Technician']) &&
    hasAnyStyle(stylesB, ['Submission', 'Technician']);
  const hasHardcoreOrHeel =
    hasAnyStyle(stylesA, ['Hardcore', 'Dirty Heel', 'Brawler']) &&
    hasAnyStyle(stylesB, ['Hardcore', 'Dirty Heel', 'Brawler']);
  const hasShowmanOrSuper =
    hasAnyStyle(stylesA, ['Showman', 'Supernatural']) ||
    hasAnyStyle(stylesB, ['Showman', 'Supernatural']);

  // Tier 1 (20+ Chem): Defensive Assist & Quick Combo
  const tier1: TeamMoveDef = {
    id: 'team_t1_assist',
    name: hasHighFlyer ? 'Tandem Dropkick Intercept' : 'Double Lariat Shield',
    tier: 1,
    kind: 'assist',
    staminaCost: 16,
    power: 1.75,
    crowdBonus: 20,
    styleTag: 'TIER 1 • TAG SYNERGY (20+ CHEM)',
    description:
      'Quick tandem strike that deals solid combo damage and grants +15% partner defensive assist.',
  };

  // Tier 2 (45+ Chem): Style-Specific Combination Attack
  let tier2: TeamMoveDef;
  if (hasPowerOrGiant && hasHighFlyer) {
    tier2 = {
      id: 'team_t2_launchpad',
      name: 'Launchpad Missile Dropkick',
      tier: 2,
      kind: 'combo',
      staminaCost: 24,
      power: 2.25,
      crowdBonus: 30,
      styleTag: 'POWERHOUSE × HIGH FLYER',
      description: 'The powerhouse catapults the high-flyer across the ring into a supersonic impact!',
    };
  } else if (bothSubmission) {
    tier2 = {
      id: 'team_t2_limb_trap',
      name: 'Twin Joint-Breaker Trap',
      tier: 2,
      kind: 'combo',
      staminaCost: 24,
      power: 2.2,
      crowdBonus: 28,
      styleTag: 'SUBMISSION × TECHNICIAN',
      description: 'Simultaneous armbar and kneebar torque that shreds enemy stamina and HP!',
    };
  } else if (hasHardcoreOrHeel) {
    tier2 = {
      id: 'team_t2_alley_beatdown',
      name: 'Alley-Oop Street Guillotine',
      tier: 2,
      kind: 'combo',
      staminaCost: 24,
      power: 2.3,
      crowdBonus: 26,
      styleTag: 'BRAWLER × HARDCORE',
      description: 'Brutal high-low street combo that rattles the opponent with ruthless force.',
    };
  } else if (hasShowmanOrSuper) {
    tier2 = {
      id: 'team_t2_spotlight',
      name: 'Spotlight Stereo Enzuigiri',
      tier: 2,
      kind: 'combo',
      staminaCost: 22,
      power: 2.15,
      crowdBonus: 36,
      styleTag: 'SHOWMAN × FLAIR',
      description: 'Synchronized flashy strike combo that sends Crowd Hype through the roof!',
    };
  } else {
    tier2 = {
      id: 'team_t2_double_suplex',
      name: 'Stereo Snap Suplex',
      tier: 2,
      kind: 'combo',
      staminaCost: 24,
      power: 2.2,
      crowdBonus: 28,
      styleTag: 'STRONG STYLE COMBO',
      description: 'Crisp high-angle tandem suplex driven by earned ring chemistry.',
    };
  }

  // Tier 3 (75+ Chem): Signature Team Finisher
  let tier3: TeamMoveDef;
  if (hasPowerOrGiant && hasHighFlyer) {
    tier3 = {
      id: 'team_t3_doomsday_press',
      name: 'Doomsday Launchpad Splash',
      tier: 3,
      kind: 'finisher',
      staminaCost: 30,
      power: 2.95,
      crowdBonus: 44,
      styleTag: 'POWER × FLIGHT FINISHER',
      description:
        'Elevated electric-chair hoist into a diving top-rope crash! Signature Powerhouse + High-Flyer finisher.',
    };
  } else if (bothSubmission) {
    tier3 = {
      id: 'team_t3_stereo_lock',
      name: 'Stereo Dragon-Sleeper & Crab',
      tier: 3,
      kind: 'finisher',
      staminaCost: 30,
      power: 2.9,
      crowdBonus: 42,
      styleTag: 'TWIN SUBMISSION FINISHER',
      description:
        'Unbreakable dual submission stretching neck and spine simultaneously! Drains massive rival stamina.',
    };
  } else if (hasHardcoreOrHeel) {
    tier3 = {
      id: 'team_t3_shatter_bomb',
      name: '3D Street-Shatter Powerbomb',
      tier: 3,
      kind: 'finisher',
      staminaCost: 32,
      power: 3.05,
      crowdBonus: 40,
      styleTag: 'HARDCORE BRAWLER FINISHER',
      description: 'Flapjack toss straight into a neck-snapping cutter-powerbomb!',
    };
  } else if (hasShowmanOrSuper) {
    tier3 = {
      id: 'team_t3_eclipse_driver',
      name: 'Grand Finale Eclipse Driver',
      tier: 3,
      kind: 'finisher',
      staminaCost: 30,
      power: 2.85,
      crowdBonus: 52,
      styleTag: 'MAIN-EVENT FINISHER',
      description: 'Arena-shaking theatrical tandem driver that explodes Crowd Hype!',
    };
  } else {
    tier3 = {
      id: 'team_t3_total_elim',
      name: 'Total Elimination Suplex',
      tier: 3,
      kind: 'finisher',
      staminaCost: 30,
      power: 2.95,
      crowdBonus: 42,
      styleTag: 'LEGENDARY DUO FINISHER',
      description: 'High-low spinning kick + bridging suplex combination honed through shared battles!',
    };
  }

  return [tier1, tier2, tier3];
}

export function getUnlockedTeamMoves(
  data: SaveData,
  idA: string,
  idB: string
): {
  chemistry: number;
  affinity: number;
  tier: 0 | 1 | 2 | 3;
  tierLabel: string;
  unlocked: TeamMoveDef[];
  nextLocked: TeamMoveDef | null;
  requirementText: string;
} {
  const rel = getRelationshipReadonly(data, idA, idB);
  const chemistry = rel?.chemistry ?? 0;
  const affinity = rel?.affinity ?? 0;
  const info = getTeamChemistryTier(chemistry);
  const allMoves = getStylePairTeamMoves(idA, idB);

  const unlocked = allMoves.filter((m) => m.tier <= info.tier);
  const nextLocked = allMoves.find((m) => m.tier > info.tier) ?? null;

  let requirementText = 'All Team Chemistry moves unlocked!';
  if (nextLocked) {
    const needed = nextLocked.tier === 1 ? 20 : nextLocked.tier === 2 ? 45 : 75;
    const diff = Math.max(1, needed - chemistry);
    requirementText = `Need ${needed} Chemistry (+${diff} more via winning/training/defending together) to unlock ${nextLocked.name}`;
  }

  return {
    chemistry,
    affinity,
    tier: info.tier,
    tierLabel: info.label,
    unlocked,
    nextLocked,
    requirementText,
  };
}

export function getRelationshipsForWrestler(
  data: SaveData,
  wrestlerId: string
): Array<{ partnerId: string; rel: PairRelationship }> {
  if (!data.relationships) return [];
  const results: Array<{ partnerId: string; rel: PairRelationship }> = [];
  for (const rel of Object.values(data.relationships)) {
    if (rel.idA === wrestlerId) {
      results.push({ partnerId: rel.idB, rel });
    } else if (rel.idB === wrestlerId) {
      results.push({ partnerId: rel.idA, rel });
    }
  }
  results.sort((a, b) => (b.rel.chemistry + Math.abs(b.rel.affinity)) - (a.rel.chemistry + Math.abs(a.rel.affinity)));
  return results;
}
