import type { InjuryKind, WrestlerState, SaveData } from '../types';

/** The one injury that locks moves when a hurt man starts a match. One lock at a time leaves him something to do. */
export function boutInjury(injuries: InjuryKind[]): InjuryKind | null {
  return injuries.find((i) => i !== 'bruised_ribs') ?? injuries[0] ?? null;
}

/** How hard a hurt man hits, as a share of his strength. */
export function injuryStrength(w: Pick<WrestlerState, 'injuries' | 'neckInjury'>): number {
  return w.neckInjury ? 0.78 : w.injuries.length > 0 ? 0.9 : 1;
}

const KINDS: InjuryKind[] = ['sprained_wrist', 'tweaked_back', 'sore_shoulder', 'bruised_ribs'];

type Fighter = { templateId: string; injury: InjuryKind | null };
type RivalFighter = Fighter & { ko: boolean; activeSlot: number; hp: number; maxHp: number };

/**
 * At the final bell your own men keep what they picked up, until a Physio Kit heals it. A rival's injury
 * heals after his next match (owner, December 27, #194), so he keeps only one picked up in this one.
 */
export function recordMatchInjuries(
  data: SaveData,
  units: Fighter[],
  rivals: RivalFighter[] = [],
  everyoneInRing = false
): void {
  for (const unit of units) {
    const w = data.rosterIds.includes(unit.templateId) ? data.wrestlers[unit.templateId] : undefined;
    if (w && unit.injury && !w.injuries.includes(unit.injury)) w.injuries.push(unit.injury);
  }
  for (const unit of rivals) {
    const w = data.rosterIds.includes(unit.templateId) ? undefined : data.wrestlers[unit.templateId];
    // A gauntlet man still waiting his turn has not had his match. In a royal nobody waits outside:
    // the men with no slot are brawling in the ring
    const waiting = !everyoneInRing && !unit.ko && unit.activeSlot < 0 && unit.hp >= unit.maxHp;
    if (!w || waiting) continue;
    const carried = boutInjury(w.injuries);
    w.injuries = unit.injury && unit.injury !== carried ? [unit.injury] : [];
  }
}

/** A match elsewhere in the world: the old hurt is over, and a losing man may come out with a new one. */
export function simulatedInjury(w: Pick<WrestlerState, 'injuries'>, chance: number): boolean {
  const hurt = Math.random() < chance;
  w.injuries = hurt ? [KINDS[Math.floor(Math.random() * KINDS.length)]] : [];
  return hurt;
}
