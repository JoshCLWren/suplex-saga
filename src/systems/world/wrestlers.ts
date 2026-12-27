// Every wrestler's one record in the save, made or brought up to date.
import { ALL_WRESTLER_LIST, WRESTLER_TEMPLATES } from '../../data/roster';
import type { OverworldRoomId, SaveData, WrestlerPromise, WrestlerState } from '../../types';

const ROOMS: OverworldRoomId[] = ['dojo', 'arena', 'streets', 'grocery', 'bank', 'jail'];

export const STABLE_COLORS = ['#ff6b6b', '#ffa94d', '#69db7c', '#74c0fc', '#da77f2', '#ffd43b', '#38d9ff', '#ff8787'];

export function buildAuthoritativeWrestlerState(
  id: string,
  opts: {
    stableId?: string | null;
    isCaptain?: boolean;
    location?: OverworldRoomId;
    inJail?: boolean;
  } = {}
): WrestlerState {
  const tpl = WRESTLER_TEMPLATES[id] ?? ALL_WRESTLER_LIST[0];
  return {
    id: tpl.id,
    level: 1,
    xp: 0,
    hp: tpl.baseStats.maxHp,
    maxHp: tpl.baseStats.maxHp,
    sta: tpl.baseStats.maxSta,
    maxSta: tpl.baseStats.maxSta,
    strike: tpl.baseStats.strike,
    grapple: tpl.baseStats.grapple,
    def: tpl.baseStats.def,
    spd: tpl.baseStats.spd,
    bonusStrike: 0,
    bonusGrapple: 0,
    bonusSta: 0,
    bonusHp: 0,
    wins: 0,
    losses: 0,
    stableId: opts.stableId ?? null,
    popularity: 10,
    faceMeter: 0, // Everyone starts neutral 0/0 unless history establishes otherwise
    heelMeter: 0,
    ruleBreakerXp: 0,
    ruleBreakerLevel: 0,
    injuries: [],
    neckInjury: false,
    loyalty: opts.isCaptain ? 100 : 55,
    equippedWeaponId: null,
    championshipHistory: [],
    criminalRecord: {
      offenses: 0,
      inJail: Boolean(opts.inJail),
      sentence: null,
      totalArrests: opts.inJail ? 1 : 0,
    },
    currentLocation: opts.inJail ? 'jail' : (opts.location ?? 'dojo'),
    rivalIds: [],
    promises: [],
    revengePact: null,
  };
}

/**
 * Ensures all 64 wrestlers exist in `data.wrestlers` as single authoritative records,
 * migrating any older save data seamlessly without losing progression.
 */
export function ensureAll64WrestlersInitialized(data: SaveData): void {
  if (!data.wrestlers) data.wrestlers = {};
  const playerSet = new Set(data.rosterIds);
  const jailedRosterSet = new Set(data.jailedRosterIds ?? []);
  const jailedFreeSet = new Set(data.jailedWrestlerIds ?? []);

  const stableByMember = new Map<string, string>();
  for (const rs of data.rivalStables) {
    for (const mid of rs.memberIds) {
      stableByMember.set(mid, rs.id);
    }
  }

  for (let i = 0; i < ALL_WRESTLER_LIST.length; i++) {
    const tpl = ALL_WRESTLER_LIST[i];
    const id = tpl.id;
    const isPlayer = playerSet.has(id);
    const isCaptain = data.rosterIds[0] === id;
    const stableId = isPlayer ? 'player' : (stableByMember.get(id) ?? null);
    const isJailed = (isCaptain && data.inJail) || jailedRosterSet.has(id) || jailedFreeSet.has(id);
    const defaultLoc: OverworldRoomId = isJailed
      ? 'jail'
      : isPlayer
        ? (data.currentRoom ?? 'dojo')
        : ROOMS[i % (ROOMS.length - 1)];

    const existing = data.wrestlers[id] as Partial<WrestlerState> | undefined;
    const base = buildAuthoritativeWrestlerState(id, {
      stableId,
      isCaptain,
      location: defaultLoc,
      inJail: isJailed,
    });

    if (!existing) {
      data.wrestlers[id] = base;
    } else {
      const migratedPromises: WrestlerPromise[] = Array.isArray(existing.promises) ? existing.promises : [];
      // Migrate legacy revengePact into promises array if not already present
      if (existing.revengePact && !migratedPromises.some((p) => p.type === 'revenge')) {
        migratedPromises.push({
          id: `promise_rev_${id}`,
          type: 'revenge',
          requesterId: id,
          targetWrestlerId: existing.revengePact.targetWrestlerId,
          targetWrestlerName: existing.revengePact.targetWrestlerName,
          targetStableId: existing.revengePact.targetStableId,
          targetStableName: existing.revengePact.targetStableName,
          reason: `Personal vendetta against ${existing.revengePact.targetWrestlerName}`,
          criteriaText: `Defeat ${existing.revengePact.targetWrestlerName} directly in a match (they must participate!).`,
          matchesLeft: existing.revengePact.matchesLeft,
          failureConsequence: 'Severe trust loss (-35 Affinity) and potential Double-Cross betrayal.',
        });
      }

      const prevCrim = existing.criminalRecord;
      const legacyOffenses = data.jailOffenses?.[id] ?? 0;

      data.wrestlers[id] = {
        ...base,
        ...existing,
        id,
        stableId,
        wins: Number.isFinite(existing.wins) ? Math.max(0, existing.wins!) : isCaptain ? data.wins : 0,
        losses: Number.isFinite(existing.losses) ? Math.max(0, existing.losses!) : isCaptain ? data.losses : 0,
        popularity: Number.isFinite(existing.popularity)
          ? Math.max(0, existing.popularity!)
          : isCaptain
            ? data.popularity
            : base.popularity,
        faceMeter: Number.isFinite(existing.faceMeter)
          ? Math.max(0, Math.min(100, existing.faceMeter!))
          : isCaptain
            ? (data.faceMeter ?? 0)
            : 0,
        heelMeter: Number.isFinite(existing.heelMeter)
          ? Math.max(0, Math.min(100, existing.heelMeter!))
          : isCaptain
            ? (data.heelMeter ?? 0)
            : 0,
        ruleBreakerXp: Number.isFinite(existing.ruleBreakerXp)
          ? Math.max(0, existing.ruleBreakerXp!)
          : isCaptain
            ? (data.ruleBreakerXp ?? 0)
            : 0,
        ruleBreakerLevel: Number.isFinite(existing.ruleBreakerLevel)
          ? Math.max(0, existing.ruleBreakerLevel!)
          : isCaptain
            ? (data.ruleBreakerLevel ?? 0)
            : 0,
        injuries: Array.isArray(existing.injuries) ? [...existing.injuries] : [],
        equippedWeaponId: typeof existing.equippedWeaponId === 'string' ? existing.equippedWeaponId : null,
        championshipHistory: Array.isArray(existing.championshipHistory) ? [...existing.championshipHistory] : [],
        criminalRecord: {
          offenses: Math.max(prevCrim?.offenses ?? 0, legacyOffenses),
          inJail: Boolean(prevCrim?.inJail ?? isJailed),
          sentence: prevCrim?.sentence ?? (isCaptain && data.inJail ? data.jailSentence : null),
          totalArrests: Math.max(prevCrim?.totalArrests ?? 0, isJailed ? 1 : 0),
          lastCrime: prevCrim?.lastCrime,
        },
        currentLocation:
          existing.currentLocation && ROOMS.includes(existing.currentLocation) ? existing.currentLocation : defaultLoc,
        rivalIds: Array.isArray(existing.rivalIds) ? [...existing.rivalIds] : [],
        promises: migratedPromises,
        revengePact: existing.revengePact ?? null,
      };
    }
  }
}
