// How keen a rival is to go up top, by what kind of wrestler he is
import type { Stance } from '../data/moves/format';
import type { Archetype, WrestlingStyle } from '../types';
import { RIVAL } from '../scenes/battle/tuning';

export type ClimbKind = 'flyer' | 'other' | 'heavy';

export function climbKind(archetype: Archetype | undefined, styles: WrestlingStyle[]): ClimbKind {
  if (styles.includes('High Flyer') || archetype === 'High-Flyer' || archetype === 'Showman') return 'flyer';
  if (archetype === 'Giant' || archetype === 'Powerhouse') return 'heavy';
  return 'other';
}

/** Chance he climbs, given he has a dive that works on a man in this stance. */
export function climbChance(kind: ClimbKind, target: Stance): number {
  return RIVAL.climbPost[target === 'down' ? 'down' : 'standing'][kind];
}
