// Portrait singles can use a tighter ring crop and larger athletes. Other formats keep
// their existing ring and team width budgets, even when only one man is active.
import { GYM } from '../../data/arenaFile/gym';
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

const portraitPhone = (w: number, h: number): boolean => w <= GYM.camera.portraitMaxWidth && h > w;

function soloTeam(units: readonly CompositionUnit[]): boolean {
  const active = units.filter((unit) => unit.activeSlot >= 0 && !unit.ko);
  return active.length === 1 && !active[0]?.onApron;
}

export function ordinaryRingSingles(bout: CompositionBout, floorView: boolean): boolean {
  const { match } = bout;
  return (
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

export function portraitRingSingles(bout: CompositionBout, w: number, h: number, floorView: boolean): boolean {
  return portraitPhone(w, h) && ordinaryRingSingles(bout, floorView);
}

export function portraitRingZoom(bout: CompositionBout, w: number, h: number, floorView: boolean): number {
  return portraitRingSingles(bout, w, h, floorView)
    ? GYM.camera.portraitSinglesFill
    : portraitPhone(w, h)
      ? GYM.camera.portraitOtherFill
      : GYM.camera.desktopFill;
}

export function wrestlerWidthDivisor(count: number, singles: boolean): number {
  const d = GYM.camera.wrestlerWidthDivisor;
  return count >= 3 ? d.many : count === 2 ? d.pair : singles ? d.singles : d.other;
}
