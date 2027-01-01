// Shared attributes, style and ranking policy for regular simulated bouts.
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { getStyleEffectiveness } from '../../data/styles';
import type { RivalStable, SaveData, WrestlerState, WrestlerTemplate } from '../../types';

export function wrestlerMatchPower(w: WrestlerState, tpl: WrestlerTemplate, oppIds: string[]): number {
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

  return unitPower;
}

export function matchVariance(random: () => number): number {
  return 0.88 + random() * 0.24;
}

export function recordRivalResult(data: SaveData, winner: RivalStable, loser: RivalStable, random: () => number): void {
  data.totalWorldMatches = (data.totalWorldMatches ?? 0) + 1;
  const delta = 26 + Math.floor(random() * 18);
  winner.rankPoints += delta;
  winner.wins += 1;
  loser.rankPoints = Math.max(700, loser.rankPoints - Math.round(delta * 0.72));
  loser.losses += 1;
}
