// Portrait singles can use a tighter ring crop and larger athletes. Other formats keep
// their existing ring and team width budgets, even when only one man is active.
import type { MatchDef } from '../../types';
import type { CombatUnit } from './types';

type CompositionMatch = Pick<
  MatchDef,
  'format' | 'activeSlots' | 'playerSlots' | 'rivalSlots' | 'areaMatchType' | 'isGauntlet' | 'isRoyal' | 'isSteelCage'
>;
type CompositionUnit = Pick<CombatUnit, 'activeSlot' | 'ko' | 'onApron'>;

export interface CompositionBout {
  match: CompositionMatch;
  players: readonly CompositionUnit[];
  rivals: readonly CompositionUnit[];
}

const portraitPhone = (w: number, h: number): boolean => w <= 780 && h > w;

function soloTeam(units: readonly CompositionUnit[]): boolean {
  const active = units.filter((unit) => unit.activeSlot >= 0 && !unit.ko);
  return active.length === 1 && !active[0]?.onApron;
}

export function portraitRingSingles(bout: CompositionBout, w: number, h: number, floorView: boolean): boolean {
  const { match } = bout;
  return (
    portraitPhone(w, h) &&
    !floorView &&
    match.format === '1v1' &&
    (match.playerSlots ?? match.activeSlots) === 1 &&
    (match.rivalSlots ?? match.activeSlots) === 1 &&
    !match.areaMatchType &&
    !match.isGauntlet &&
    !match.isRoyal &&
    !match.isSteelCage &&
    soloTeam(bout.players) &&
    soloTeam(bout.rivals)
  );
}

export function portraitRingZoom(bout: CompositionBout, w: number, h: number, floorView: boolean): number {
  return portraitRingSingles(bout, w, h, floorView) ? 1.58 : portraitPhone(w, h) ? 1.45 : 1;
}

export function wrestlerWidthDivisor(count: number, singles: boolean): number {
  return count >= 3 ? 380 : count === 2 ? 330 : singles ? 225 : 290;
}
