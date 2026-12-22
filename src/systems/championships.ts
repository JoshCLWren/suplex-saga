import { WRESTLER_TEMPLATES } from '../data/roster';
import type {
  ChampionshipBelt,
  RivalStable,
  SaveData,
  TitleTier,
  VenueId,
} from '../types';

export function createInitialChampionships(
  rivalStables: RivalStable[],
  playerRosterIds: string[],
  legacyPlayerTitles?: Record<TitleTier, boolean>
): Record<TitleTier, ChampionshipBelt> {
  const findHoldersForTier = (tier: TitleTier, count: number): { ids: string[]; stableName: string } => {
    if (legacyPlayerTitles?.[tier] && playerRosterIds.length > 0) {
      return { ids: playerRosterIds.slice(0, count), stableName: 'Player Stable' };
    }
    const holderStable =
      rivalStables.find((s) => s.titlesHeld.includes(tier)) ??
      rivalStables[tier === 'trios' ? 0 : tier === 'tag' ? 1 : 2] ??
      rivalStables[0];
    const ids = holderStable ? holderStable.memberIds.slice(0, count) : [];
    return { ids, stableName: holderStable?.name ?? 'Vacant' };
  };

  const makeBelt = (
    tier: TitleTier,
    name: string,
    division: string,
    venueId: VenueId,
    venueName: string,
    slotCount: number
  ): ChampionshipBelt => {
    const init = findHoldersForTier(tier, slotCount);
    const holderNames = init.ids.map((id) => WRESTLER_TEMPLATES[id]?.name ?? id);
    return {
      id: `belt_${tier}`,
      tier,
      name,
      division,
      venueId,
      venueName,
      holderIds: init.ids,
      reignStartMatch: 0,
      defenses: 0,
      history: init.ids.length > 0
        ? [
            {
              holderIds: [...init.ids],
              holderNames,
              stableName: init.stableName,
              wonAtMatch: 0,
              defenses: 0,
              venueName,
              howChanged: 'Inaugural Champion',
            },
          ]
        : [],
    };
  };

  return {
    singles: makeBelt(
      'singles',
      'Heavyweight Singles Championship',
      '1v1 Singles Division',
      'stadium',
      'Titan Dome Stadium',
      1
    ),
    tag: makeBelt(
      'tag',
      'World Tag Team Championships',
      '2v2 Tag Division',
      'warehouse',
      'Underground Warehouse',
      2
    ),
    trios: makeBelt(
      'trios',
      'Six-Man Trios Championships',
      '3v3 Trios Division',
      'stadium',
      'Titan Dome Stadium',
      3
    ),
  };
}

/**
 * Synchronizes legacy stable-level title flags (`data.titles`, `data.champion`, `rivalStable.titlesHeld`)
 * directly from the authoritative physical `data.championships` belts.
 * Because belts belong to individual wrestler IDs, if a champion leaves a stable,
 * the belt automatically follows them to their new stable!
 */
export function syncLegacyTitleFlags(data: SaveData): void {
  if (!data.championships) return;
  const playerSet = new Set(data.rosterIds);

  // Clear rival stable title arrays first
  for (const rs of data.rivalStables) {
    rs.titlesHeld = [];
  }

  let playerHoldsAny = false;
  (['singles', 'tag', 'trios'] as TitleTier[]).forEach((tier) => {
    const belt = data.championships[tier];
    if (!belt) {
      data.titles[tier] = false;
      return;
    }

    // A stable holds the belt if the primary holder (or majority of holders) belongs to that stable
    const primaryHolderId = belt.holderIds[0];
    const inPlayerCount = belt.holderIds.filter((id) => playerSet.has(id)).length;
    const playerOwns =
      belt.holderIds.length > 0 &&
      (playerSet.has(primaryHolderId) || inPlayerCount > belt.holderIds.length / 2);

    data.titles[tier] = playerOwns;
    if (playerOwns) {
      playerHoldsAny = true;
    } else if (primaryHolderId) {
      const holderStable = data.rivalStables.find((s) => s.memberIds.includes(primaryHolderId));
      if (holderStable && !holderStable.titlesHeld.includes(tier)) {
        holderStable.titlesHeld.push(tier);
      }
    }
  });

  data.champion = playerHoldsAny;
}

export function awardChampionship(
  data: SaveData,
  tier: TitleTier,
  newHolderIds: string[],
  stableName: string,
  venueName: string,
  howChanged: string
): void {
  const belt = data.championships?.[tier];
  if (!belt || newHolderIds.length === 0) return;

  const slotCount = tier === 'singles' ? 1 : tier === 'tag' ? 2 : 3;
  const trimmedHolders = newHolderIds.slice(0, slotCount);
  const sameHolders =
    belt.holderIds.length === trimmedHolders.length &&
    belt.holderIds.every((id) => trimmedHolders.includes(id));

  if (sameHolders) {
    recordTitleDefense(data, tier);
    return;
  }

  // Close previous reign
  const lastReign = belt.history[belt.history.length - 1];
  if (lastReign && lastReign.lostAtMatch === undefined) {
    lastReign.lostAtMatch = data.totalWorldMatches ?? 0;
    lastReign.defenses = belt.defenses;
  }

  const holderNames = trimmedHolders.map((id) => WRESTLER_TEMPLATES[id]?.name ?? id);
  belt.holderIds = [...trimmedHolders];
  belt.reignStartMatch = data.totalWorldMatches ?? 0;
  belt.defenses = 0;
  belt.venueName = venueName;
  belt.history.push({
    holderIds: [...trimmedHolders],
    holderNames,
    stableName,
    wonAtMatch: data.totalWorldMatches ?? 0,
    defenses: 0,
    venueName,
    howChanged,
  });

  // Record on each individual wrestler's persistent championship history
  for (const wid of trimmedHolders) {
    const w = data.wrestlers[wid];
    if (w) {
      if (!Array.isArray(w.championshipHistory)) w.championshipHistory = [];
      w.championshipHistory.push(`Won ${belt.name} (${venueName}, ${howChanged})`);
    }
  }

  syncLegacyTitleFlags(data);
}

export function recordTitleDefense(data: SaveData, tier: TitleTier): void {
  const belt = data.championships?.[tier];
  if (!belt) return;
  belt.defenses += 1;
  const lastReign = belt.history[belt.history.length - 1];
  if (lastReign && lastReign.lostAtMatch === undefined) {
    lastReign.defenses = belt.defenses;
  }
}

export function getWrestlerBelts(data: SaveData, wrestlerId: string): ChampionshipBelt[] {
  if (!data.championships) return [];
  return (['singles', 'tag', 'trios'] as TitleTier[])
    .map((tier) => data.championships[tier])
    .filter((b): b is ChampionshipBelt => Boolean(b) && b.holderIds.includes(wrestlerId));
}

export function isWrestlerBeltHolder(data: SaveData, wrestlerId: string): boolean {
  return getWrestlerBelts(data, wrestlerId).length > 0;
}

export function getBeltHolderStable(
  data: SaveData,
  tier: TitleTier
): { isPlayer: boolean; name: string; stable?: RivalStable; holderIds: string[] } {
  const belt = data.championships?.[tier];
  if (!belt || belt.holderIds.length === 0) {
    return { isPlayer: false, name: 'Vacant', holderIds: [] };
  }
  const primaryId = belt.holderIds[0];
  if (data.rosterIds.includes(primaryId)) {
    return { isPlayer: true, name: data.stableName, holderIds: [...belt.holderIds] };
  }
  const rs = data.rivalStables.find((s) => s.memberIds.includes(primaryId));
  if (rs) {
    return { isPlayer: false, name: rs.name, stable: rs, holderIds: [...belt.holderIds] };
  }
  const holderName = WRESTLER_TEMPLATES[primaryId]?.name ?? 'Independent Champion';
  return { isPlayer: false, name: `${holderName} (Free Agent)`, holderIds: [...belt.holderIds] };
}
