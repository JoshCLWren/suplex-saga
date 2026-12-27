// The man knocked out cold is taken to the hospital and misses matches (owner, December 27, #222).
import { WRESTLER_TEMPLATES } from '../data/roster';
import type { InjuryKind, SaveData } from '../types';

/** What it costs to leave early, for each match still to be missed. */
export const CHECK_OUT_PER_MATCH = 75;

type Fighter = { templateId: string; injury: InjuryKind | null; outCold?: boolean };

/** Your captain is never held: with no partner that would leave nobody to book. */
export function inHospital(data: SaveData, id: string): boolean {
  return id !== data.rosterIds[0] && (data.wrestlers[id]?.hospitalMatches ?? 0) > 0;
}

/** Out cold is one match. Picking up an injury with it, or going in already hurt, adds one each. */
export function stayLength(newInjury: boolean, alreadyHurt: boolean): number {
  return 1 + Number(newInjury) + Number(alreadyHurt);
}

/**
 * At the final bell: every man already in has now missed one match, then the knocked-out men are taken in.
 * Call it before recordMatchInjuries, which rewrites what a man was carrying. Returns lines for the news.
 */
export function recordHospitalStays(data: SaveData, fighters: Fighter[]): string[] {
  for (const w of Object.values(data.wrestlers)) {
    if (w.hospitalMatches) w.hospitalMatches -= 1;
  }
  const news: string[] = [];
  for (const unit of fighters) {
    const w = data.wrestlers[unit.templateId];
    if (!w || !unit.outCold || unit.templateId === data.rosterIds[0]) continue;
    const newInjury = unit.injury !== null && !w.injuries.includes(unit.injury);
    w.hospitalMatches = stayLength(newInjury, w.injuries.length > 0 || Boolean(w.neckInjury));
    const name = WRESTLER_TEMPLATES[w.id]?.name ?? w.id;
    const matches = w.hospitalMatches === 1 ? '1 match' : `${w.hospitalMatches} matches`;
    news.push(`HOSPITAL! ${name} was knocked out cold and will miss ${matches}.`);
  }
  return news;
}

export function checkOutCost(data: SaveData, id: string): number {
  return (data.wrestlers[id]?.hospitalMatches ?? 0) * CHECK_OUT_PER_MATCH;
}

/** Pay to have your own man seen to now. */
export function checkOut(data: SaveData, id: string): boolean {
  const w = data.wrestlers[id];
  const cost = checkOutCost(data, id);
  if (!w || !data.rosterIds.includes(id) || cost === 0 || data.cash < cost) return false;
  data.cash -= cost;
  w.hospitalMatches = 0;
  return true;
}
