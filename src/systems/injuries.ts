import type { InjuryKind, WrestlerState, SaveData } from '../types';

/** The one injury that locks moves when a hurt man starts a match. One lock at a time leaves him something to do. */
export function boutInjury(injuries: InjuryKind[]): InjuryKind | null {
  return injuries.find((i) => i !== 'bruised_ribs') ?? injuries[0] ?? null;
}

/** How hard a hurt man hits, as a share of his strength. */
export function injuryStrength(w: Pick<WrestlerState, 'injuries' | 'neckInjury'>): number {
  return w.neckInjury ? 0.78 : w.injuries.length > 0 ? 0.9 : 1;
}

/** At the final bell your own men keep what they picked up, until a Physio Kit heals it. */
export function recordMatchInjuries(data: SaveData, units: { templateId: string; injury: InjuryKind | null }[]): void {
  for (const unit of units) {
    const w = data.rosterIds.includes(unit.templateId) ? data.wrestlers[unit.templateId] : undefined;
    if (w && unit.injury && !w.injuries.includes(unit.injury)) w.injuries.push(unit.injury);
  }
}
