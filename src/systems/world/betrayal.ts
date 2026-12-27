// Loyalty lost, and a man walking out on the stable.
import { ALL_WRESTLER_LIST, generateRandomStableName, WRESTLER_TEMPLATES } from '../../data/roster';
import type { RivalStable, SaveData } from '../../types';
import { syncLegacyTitleFlags } from '../championships';
import { getRelationshipReadonly, recordBetrayal } from '../relationships';
import { STABLE_COLORS } from './wrestlers';
import { adjustWrestlerMorality } from './character';
import { resolveProtectTeammatePromises } from './jail';

/** Losing a match costs every free stablemate but the captain some loyalty. */
export function applyDefeatLoyaltyLoss(data: SaveData): void {
  for (let i = 1; i < data.rosterIds.length; i++) {
    const id = data.rosterIds[i];
    const w = data.wrestlers[id];
    const jailed =
      w?.criminalRecord?.inJail ||
      (data.jailedRosterIds ?? []).includes(id) ||
      (data.jailedWrestlerIds ?? []).includes(id);
    if (w && !jailed) w.loyalty = Math.max(0, w.loyalty - 14);
  }
}

/** Who walks out with the turncoat if he beats you, himself first. */
export function betrayalDefectors(data: SaveData, turncoatId: string): string[] {
  const leadId = data.rosterIds[0];

  // Determine which other player stablemates follow the turncoat based on relationships, loyalty & promises!
  const defectorIds: string[] = [turncoatId];
  for (let i = 1; i < data.rosterIds.length; i++) {
    const mateId = data.rosterIds[i];
    if (mateId === turncoatId) continue;
    const mate = data.wrestlers[mateId];
    if (!mate || mate.criminalRecord.inJail) continue;

    const relToTurncoat = getRelationshipReadonly(data, mateId, turncoatId);
    const relToLead = getRelationshipReadonly(data, mateId, leadId);
    const turncoatPull = (relToTurncoat?.affinity ?? 0) + (relToTurncoat?.chemistry ?? 0) * 0.6;
    const leadPull = (relToLead?.affinity ?? 0) + mate.loyalty * 0.9;
    const hasBrokenPromise = mate.promises.some((p) => p.matchesLeft <= 1);

    // Defect if closer to turncoat than captain, or deeply disloyal / angry
    if (turncoatPull > leadPull || mate.loyalty < 35 || (hasBrokenPromise && mate.loyalty < 55)) {
      defectorIds.push(mateId);
    }
  }
  return defectorIds;
}

/** The free agent a turncoat who leaves alone signs up, so his new stable has a partner for him. */
export function betrayalRecruit(data: SaveData, leavingIds: string[]) {
  return ALL_WRESTLER_LIST.find(
    (t) =>
      !data.rosterIds.includes(t.id) &&
      !data.rivalStables.some((s) => s.memberIds.includes(t.id)) &&
      !leavingIds.includes(t.id) &&
      !data.wrestlers[t.id]?.criminalRecord?.inJail
  );
}

/** Who signs a turncoat you beat: the smallest rival stable with room, or nobody. */
export function betrayalDestination(data: SaveData): RivalStable | null {
  const smallest = [...data.rivalStables].sort((a, b) => a.memberIds.length - b.memberIds.length)[0];
  return smallest && smallest.memberIds.length < 4 ? smallest : null;
}

/**
 * Betrayal resolution when a turncoat DEFEATS the player in a Double-Cross.
 * Preserves ALL persistent wrestler state, lets teammates defect based on individual
 * relationships & loyalty, forms a new competing stable (or joins one), and belts follow their holder!
 */
export function resolveBetrayalDefeat(
  data: SaveData,
  turncoatId: string
): {
  turncoatName: string;
  defectorNames: string[];
  newStableName: string;
  newStableId: string;
} {
  const leadId = data.rosterIds[0];
  const turncoat = data.wrestlers[turncoatId];
  const turncoatTpl = WRESTLER_TEMPLATES[turncoatId];
  const turncoatName = turncoatTpl?.name ?? 'Turncoat';

  const defectorIds = betrayalDefectors(data, turncoatId);

  // Remove defectors from player's roster WITHOUT deleting their persistent WrestlerState!
  data.rosterIds = data.rosterIds.filter((id) => !defectorIds.includes(id));
  data.jailedRosterIds = (data.jailedRosterIds ?? []).filter((id) => !defectorIds.includes(id));
  for (const did of defectorIds) {
    resolveProtectTeammatePromises(data, did, 'voided', 'defected from stable');
  }

  // Form a brand new competing stable with generated name, color, and identity
  const existingNames = new Set<string>([data.stableName, ...data.rivalStables.map((s) => s.name)]);
  const newStableId = `rival_stable_betrayal_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  const newStableName = generateRandomStableName(existingNames);
  const accentColor = turncoatTpl?.accentColor ?? STABLE_COLORS[data.rivalStables.length % STABLE_COLORS.length];

  const newStable: RivalStable = {
    id: newStableId,
    name: newStableName,
    rankPoints: Math.max(920, data.playerRankPoints - 40),
    wins: 1,
    losses: 0,
    memberIds: [...defectorIds],
    managerId: null,
    accentColor,
    titlesHeld: [],
  };

  // Update each defector's authoritative record (keeping stats, XP, belts, injuries, equipment!)
  for (const did of defectorIds) {
    const w = data.wrestlers[did];
    if (w) {
      w.stableId = newStableId;
      w.loyalty = did === turncoatId ? 95 : 75;
      w.currentLocation = 'arena';
      adjustWrestlerMorality(data, did, 0, 14);
      recordBetrayal(data, did, leadId, `Defected from ${data.stableName} to form ${newStableName}`);
    }
  }

  // If only 1 defector, they can optionally recruit 1 free agent so their stable can field tag matches later
  if (newStable.memberIds.length === 1) {
    const freeAgent = betrayalRecruit(data, newStable.memberIds);
    if (freeAgent) {
      newStable.memberIds.push(freeAgent.id);
      if (data.wrestlers[freeAgent.id]) {
        data.wrestlers[freeAgent.id].stableId = newStableId;
      }
    }
  }

  data.rivalStables.push(newStable);

  // Physical championships automatically follow their holders!
  syncLegacyTitleFlags(data);

  const defectorNames = defectorIds.filter((id) => id !== turncoatId).map((id) => WRESTLER_TEMPLATES[id]?.name ?? id);

  return { turncoatName, defectorNames, newStableName, newStableId };
}

/**
 * Betrayal resolution when the player BEATS the turncoat in a Double-Cross.
 * Turncoat leaves the stable and becomes a persistent free agent or joins a rival stable with grudge intact.
 */
export function resolveBetrayalVictory(data: SaveData, turncoatId: string): string {
  const leadId = data.rosterIds[0];
  const tpl = WRESTLER_TEMPLATES[turncoatId];
  const name = tpl?.name ?? 'Turncoat';

  data.rosterIds = data.rosterIds.filter((id) => id !== turncoatId);
  data.jailedRosterIds = (data.jailedRosterIds ?? []).filter((id) => id !== turncoatId);
  resolveProtectTeammatePromises(data, turncoatId, 'voided', 'left after betrayal');

  const w = data.wrestlers[turncoatId];
  if (w) {
    // Join smallest rival stable or go free agent
    const smallest = betrayalDestination(data);
    if (smallest) {
      smallest.memberIds.push(turncoatId);
      w.stableId = smallest.id;
      w.loyalty = 60;
      recordBetrayal(data, turncoatId, leadId, `Lost Double-Cross and joined ${smallest.name}`);
      syncLegacyTitleFlags(data);
      return `${name} left ${data.stableName} and signed with ${smallest.name} (rivalry active)!`;
    }
    w.stableId = null;
    w.loyalty = 50;
    recordBetrayal(data, turncoatId, leadId, `Lost Double-Cross and became a bitter free agent`);
  }

  syncLegacyTitleFlags(data);
  return `${name} left ${data.stableName} as a persistent rival free agent!`;
}
