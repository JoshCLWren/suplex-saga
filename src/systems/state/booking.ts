// Match builders. Each returns null, with a reason, when the booking is impossible.
import {
  buildAreaMatch,
  buildGauntletMatch,
  buildRoyalMatch,
  buildDoubleCrossMatch,
  buildEliminationMatch,
  buildHandicapMatch,
  buildHardcoreMatch,
  buildJailbreakRiotMatch,
  buildMatchAgainstWrestler,
  buildMatchForStable,
  buildSteelCageMatch,
  WRESTLER_TEMPLATES,
} from '../../data/roster';
import type { AreaMatchType, MatchDef, MatchFormat, RivalStable, RivalUnitDef, TitleTier } from '../../types';
import { inHospital } from '../hospital';
import { roadChallenger } from '../roadDebut';
import { gymLadder } from '../gymLadder';
import { isGymBookableModel } from '../../data/firstGym';
import { injuryStrength } from '../injuries';
import type { GameStateManager } from '../gameState';

/** All this module may touch of the game state. */
export type BookingState = Pick<
  GameStateManager,
  | 'data'
  | 'getActiveRoster'
  | 'getAvailableMembersForStable'
  | 'getAverageLevel'
  | 'getTitleHolder'
  | 'isWrestlerJailed'
  | 'lastBookingError'
>;

/**
 * Hydrates match rival units from the authoritative 64-wrestler persistent registry
 * so leveled-up former stablemates, injured rivals, and persistent champions fight with their real stats!
 */
export function hydrateMatchWithPersistentRivals(gs: BookingState, match: MatchDef): MatchDef {
  const hydrated: RivalUnitDef[] = [];
  for (const r of match.rivals) {
    const w = gs.data.wrestlers[r.id];
    const tpl = WRESTLER_TEMPLATES[r.id];
    if (!w || !tpl) {
      hydrated.push(r);
      continue;
    }
    if (inHospital(gs.data, r.id)) continue;
    // Strictly exclude jailed wrestlers from non-jail matches (never fall back to jailed lineup!)
    if (
      w.criminalRecord?.inJail &&
      !match.isJailBreak &&
      !match.isJailbreakRiot &&
      match.areaMatchType !== 'cellblock_brawl'
    ) {
      continue;
    }
    const injuryMult = injuryStrength(w);
    hydrated.push({
      ...r,
      styles: tpl.styles,
      appearance: tpl.appearance,
      maxHp: Math.max(55, Math.round(w.maxHp)),
      maxSta: Math.max(45, Math.round(w.maxSta * (w.neckInjury ? 0.85 : 1))),
      strike: Math.max(10, Math.round(w.strike * injuryMult)),
      grapple: Math.max(10, Math.round(w.grapple * injuryMult)),
      def: Math.max(8, Math.round(w.def)),
      spd: Math.max(8, Math.round(w.spd)),
    });
  }
  match.rivals = hydrated;
  return match;
}

export function getAvailableMembersForStable(gs: BookingState, stable: RivalStable): string[] {
  return Array.from(new Set(stable.memberIds)).filter(
    (id) => Boolean(WRESTLER_TEMPLATES[id]) && !gs.isWrestlerJailed(id) && !inHospital(gs.data, id)
  );
}

export function createRandomMatchForStable(
  gs: BookingState,
  stableId: string,
  forcedFormat?: MatchFormat
): MatchDef | null {
  gs.lastBookingError = null;
  if (gs.data.gym) {
    const next = gymLadder(gs.data).next;
    if (!next || next.stable !== stableId || (forcedFormat && forcedFormat !== '1v1')) {
      gs.lastBookingError = 'Booking declined: fight the next Chapter 1 challenger.';
      return null;
    }
    return createMatchAgainstWrestler(gs, next.id, next.stable, { forcedFormat: '1v1' });
  }
  const stable =
    gs.data.rivalStables.find((s) => s.id === stableId) ??
    gs.data.rivalStables.find((s) => gs.getAvailableMembersForStable(s).length > 0) ??
    gs.data.rivalStables[0];
  if (!stable) {
    gs.lastBookingError = 'Booking declined: no rival stables available!';
    return null;
  }
  const availableMembers = gs.getAvailableMembersForStable(stable);
  if (availableMembers.length === 0) {
    gs.lastBookingError = `Booking declined: ${stable.name} has no eligible wrestlers available (all jailed or in hospital)!`;
    return null;
  }
  const effectiveStable: RivalStable = { ...stable, memberIds: availableMembers };
  const built = buildMatchForStable(effectiveStable, gs.getAverageLevel(), gs.getActiveRoster().length, forcedFormat);
  if (!built) {
    gs.lastBookingError = `Booking declined: ${stable.name} only has ${availableMembers.length} distinct eligible wrestler(s) — insufficient for ${forcedFormat ?? 'this format'}!`;
    return null;
  }
  const hydrated = hydrateMatchWithPersistentRivals(gs, built);
  if (hydrated.rivals.length === 0) {
    gs.lastBookingError = `Booking declined: no eligible opponents qualified for ${stable.name}!`;
    return null;
  }
  return hydrated;
}

export function createTitleMatch(gs: BookingState, tier: TitleTier): MatchDef | null {
  gs.lastBookingError = null;
  const holder = gs.getTitleHolder(tier);
  const format: MatchFormat = tier === 'singles' ? '1v1' : tier === 'tag' ? 'tag' : 'trios';
  const requiredCount = tier === 'trios' ? 3 : tier === 'tag' ? 2 : 1;

  let stable = holder.stable;
  if (!stable) {
    const eligibleStables = gs.data.rivalStables.filter(
      (s) => gs.getAvailableMembersForStable(s).length >= requiredCount
    );
    stable =
      eligibleStables.length > 0 ? eligibleStables[Math.floor(Math.random() * eligibleStables.length)] : undefined;
  }
  if (!stable) {
    gs.lastBookingError = `Booking declined: no rival stable has ${requiredCount} distinct eligible wrestler(s) for ${tier.toUpperCase()} title bout!`;
    return null;
  }

  // Ensure the actual physical belt holders are placed first in the lineup (strictly non-jailed & distinct)!
  const rawOrdered =
    holder.holderIds.length > 0 && !holder.isPlayer
      ? [
          // A champion who has since left the stable does not wrestle for it
          ...holder.holderIds.filter((id) => stable.memberIds.includes(id) && !gs.isWrestlerJailed(id)),
          ...stable.memberIds.filter((id) => !holder.holderIds.includes(id) && !gs.isWrestlerJailed(id)),
        ]
      : stable.memberIds.filter((id) => !gs.isWrestlerJailed(id));
  const orderedIds = Array.from(new Set(rawOrdered)).filter(
    (id) => Boolean(WRESTLER_TEMPLATES[id]) && !inHospital(gs.data, id)
  );

  if (orderedIds.length < requiredCount) {
    gs.lastBookingError = `Booking declined: ${stable.name} has only ${orderedIds.length}/${requiredCount} eligible ${tier.toUpperCase()} title competitors (others jailed or in hospital)!`;
    return null;
  }

  const effectiveStable: RivalStable = { ...stable, memberIds: orderedIds };
  const built = buildMatchForStable(effectiveStable, gs.getAverageLevel(), gs.getActiveRoster().length, format, tier);
  if (!built) {
    gs.lastBookingError = `Booking declined: insufficient distinct eligible entrants for ${tier.toUpperCase()} title match!`;
    return null;
  }
  const hydrated = hydrateMatchWithPersistentRivals(gs, built);
  if (hydrated.rivals.length < requiredCount) {
    gs.lastBookingError = `Booking declined: fewer than ${requiredCount} eligible title opponents qualified!`;
    return null;
  }
  return hydrated;
}

export function createGauntlet(gs: BookingState): MatchDef {
  return buildGauntletMatch(gs.getAverageLevel(), notFreeToEnter(gs));
}

export function createRoyal(gs: BookingState): MatchDef {
  return buildRoyalMatch(gs.getAverageLevel(), notFreeToEnter(gs));
}

/** Your own men, and anybody in jail or in the hospital. */
export function notFreeToEnter(gs: BookingState): Set<string> {
  return new Set<string>([
    ...gs.data.rosterIds,
    ...Object.values(gs.data.wrestlers)
      .filter((w) => w.criminalRecord?.inJail || inHospital(gs.data, w.id))
      .map((w) => w.id),
  ]);
}

export function createDoubleCrossMatch(gs: BookingState, turncoatId: string): MatchDef | null {
  gs.lastBookingError = null;
  if (!turncoatId || !WRESTLER_TEMPLATES[turncoatId]) {
    gs.lastBookingError = 'Booking declined: turncoat wrestler not found!';
    return null;
  }
  if (gs.isWrestlerJailed(turncoatId)) {
    const name = WRESTLER_TEMPLATES[turncoatId]?.name ?? turncoatId;
    gs.lastBookingError = `Booking declined: ${name} is currently in County Jail!`;
    return null;
  }
  if (gs.data.inJail || gs.isWrestlerJailed(gs.data.rosterIds[0])) {
    gs.lastBookingError = 'Booking declined: your captain is currently in County Jail!';
    return null;
  }
  const hydrated = hydrateMatchWithPersistentRivals(gs, buildDoubleCrossMatch(turncoatId, gs.getAverageLevel()));
  if (hydrated.rivals.length === 0) {
    gs.lastBookingError = 'Booking declined: no eligible rival available for Double-Cross match!';
    return null;
  }
  return hydrated;
}

export function createSteelCageMatch(gs: BookingState): MatchDef | null {
  gs.lastBookingError = null;
  const eligibleStables = gs.data.rivalStables.filter((s) => gs.getAvailableMembersForStable(s).length >= 1);
  if (eligibleStables.length === 0) {
    gs.lastBookingError = 'Booking declined: all rival wrestlers are currently jailed/unavailable!';
    return null;
  }
  const stable = eligibleStables[Math.floor(Math.random() * eligibleStables.length)];
  const effectiveStable: RivalStable = { ...stable, memberIds: gs.getAvailableMembersForStable(stable) };
  const built = buildSteelCageMatch(effectiveStable, gs.getAverageLevel());
  if (!built) {
    gs.lastBookingError = 'Booking declined: no eligible Steel Cage opponent!';
    return null;
  }
  const hydrated = hydrateMatchWithPersistentRivals(gs, built);
  return hydrated.rivals.length > 0 ? hydrated : null;
}

export function createHardcoreMatch(gs: BookingState): MatchDef | null {
  gs.lastBookingError = null;
  const eligibleStables = gs.data.rivalStables.filter((s) => gs.getAvailableMembersForStable(s).length >= 1);
  if (eligibleStables.length === 0) {
    gs.lastBookingError = 'Booking declined: all rival wrestlers are currently jailed/unavailable!';
    return null;
  }
  const stable = eligibleStables[Math.floor(Math.random() * eligibleStables.length)];
  const effectiveStable: RivalStable = { ...stable, memberIds: gs.getAvailableMembersForStable(stable) };
  const built = buildHardcoreMatch(effectiveStable, gs.getAverageLevel());
  if (!built) {
    gs.lastBookingError = 'Booking declined: no eligible Hardcore opponent!';
    return null;
  }
  const hydrated = hydrateMatchWithPersistentRivals(gs, built);
  return hydrated.rivals.length > 0 ? hydrated : null;
}

export function createEliminationMatch(gs: BookingState): MatchDef | null {
  gs.lastBookingError = null;
  const rosterSize = gs.getActiveRoster().length;
  if (rosterSize < 2) {
    gs.lastBookingError = 'Booking declined: an elimination match needs 2 of your wrestlers!';
    return null;
  }
  const eligibleStables = gs.data.rivalStables.filter((s) => gs.getAvailableMembersForStable(s).length >= 2);
  if (eligibleStables.length === 0) {
    gs.lastBookingError = 'Booking declined: no rival stable has 2 available wrestlers for an elimination match!';
    return null;
  }
  const stable = eligibleStables[Math.floor(Math.random() * eligibleStables.length)];
  const effectiveStable: RivalStable = { ...stable, memberIds: gs.getAvailableMembersForStable(stable) };
  const built = buildEliminationMatch(effectiveStable, gs.getAverageLevel(), rosterSize);
  if (!built) {
    gs.lastBookingError = 'Booking declined: not enough eligible elimination opponents!';
    return null;
  }
  const hydrated = hydrateMatchWithPersistentRivals(gs, built);
  return hydrated.rivals.length === built.rivals.length ? hydrated : null;
}

export function createHandicapMatch(gs: BookingState, mode: 'handicap_1v2' | 'handicap_2v3'): MatchDef | null {
  gs.lastBookingError = null;
  const needed = mode === 'handicap_2v3' ? 3 : 2;
  const eligibleStables = gs.data.rivalStables.filter((s) => gs.getAvailableMembersForStable(s).length >= needed);
  if (eligibleStables.length === 0) {
    gs.lastBookingError = `Booking declined: no rival stable has ${needed} distinct available wrestlers for ${mode}!`;
    return null;
  }
  const stable = eligibleStables[Math.floor(Math.random() * eligibleStables.length)];
  const effectiveStable: RivalStable = { ...stable, memberIds: gs.getAvailableMembersForStable(stable) };
  const built = buildHandicapMatch(effectiveStable, gs.getAverageLevel(), mode);
  if (!built) {
    gs.lastBookingError = `Booking declined: insufficient distinct eligible opponents for ${mode}!`;
    return null;
  }
  const hydrated = hydrateMatchWithPersistentRivals(gs, built);
  return hydrated.rivals.length >= needed ? hydrated : null;
}

export function createJailbreakRiot(gs: BookingState, targetId?: string, isStablemate = false): MatchDef {
  return buildJailbreakRiotMatch(targetId, gs.getAverageLevel(), gs.getActiveRoster().length, {
    isStablemate,
    wantedLevel: gs.data.wantedLevel,
  });
}

export function createAreaMatch(
  gs: BookingState,
  areaMatchType: AreaMatchType,
  opponentId: string,
  opts: { isJailBreak?: boolean; stableId?: string | null } = {}
): MatchDef {
  const stable = opts.stableId ? (gs.data.rivalStables.find((s) => s.id === opts.stableId) ?? null) : null;
  return buildAreaMatch(areaMatchType, opponentId, gs.getAverageLevel(), {
    isJailBreak: opts.isJailBreak,
    stable,
  });
}

export function createMatchAgainstWrestler(
  gs: BookingState,
  wrestlerId: string,
  stableId: string | null,
  opts: { recruitOnWin?: boolean; forcedFormat?: MatchFormat; roadDebut?: true } = {}
): MatchDef | null {
  gs.lastBookingError = null;
  const road = opts.roadDebut === true;
  if (road && !roadChallenger(gs.data)) {
    gs.lastBookingError = 'No road card match is available.';
    return null;
  }
  if (gs.data.gym && !isGymBookableModel(WRESTLER_TEMPLATES[wrestlerId]?.appearance.model ?? '')) {
    gs.lastBookingError = 'Booking declined: this fighter is not yet ready for gym bouts.';
    return null;
  }
  if (gs.data.gym) {
    const next = road ? roadChallenger(gs.data) : gymLadder(gs.data).next;
    if (
      !next ||
      next.id !== wrestlerId ||
      next.stable !== stableId ||
      (opts.forcedFormat && opts.forcedFormat !== '1v1') ||
      opts.recruitOnWin
    ) {
      gs.lastBookingError = road
        ? 'Booking declined: fight your next hall contender.'
        : 'Booking declined: fight the next Chapter 1 challenger.';
      return null;
    }
    opts = { forcedFormat: '1v1' };
  }
  if (gs.isWrestlerJailed(wrestlerId)) {
    const name = WRESTLER_TEMPLATES[wrestlerId]?.name ?? wrestlerId;
    gs.lastBookingError = `Booking declined: ${name} is currently in County Jail and cannot compete!`;
    return null;
  }

  if (inHospital(gs.data, wrestlerId)) {
    const name = WRESTLER_TEMPLATES[wrestlerId]?.name ?? wrestlerId;
    gs.lastBookingError = `Booking declined: ${name} is in the hospital and cannot compete!`;
    return null;
  }

  const rawStable = stableId ? (gs.data.rivalStables.find((s) => s.id === stableId) ?? null) : null;
  const effectiveStable: RivalStable | null = rawStable
    ? {
        ...rawStable,
        memberIds: getAvailableMembersForStable(gs, rawStable),
      }
    : null;

  const built = buildMatchAgainstWrestler(
    wrestlerId,
    effectiveStable,
    gs.getAverageLevel(),
    gs.getActiveRoster().length,
    opts
  );
  if (!built) {
    gs.lastBookingError = `Booking declined: not enough distinct eligible wrestlers for ${opts.forcedFormat ?? 'this format'}!`;
    return null;
  }
  const hydrated = hydrateMatchWithPersistentRivals(gs, built);
  if (hydrated.rivals.length === 0) {
    gs.lastBookingError = `Booking declined: no eligible opponents qualified!`;
    return null;
  }
  if (road) hydrated.roadDebut = true;
  return hydrated;
}
