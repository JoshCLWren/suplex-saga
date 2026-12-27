// Whether a rival left in the ring goes out after the man on the floor (#216).
import { RIVAL } from '../scenes/battle/tuning';
import type { WrestlingStyle } from '../types';

/** The styles that would rather fight on the floor than wait for a referee. */
const AGGRESSIVE: ReadonlyArray<WrestlingStyle> = ['Brawler', 'Hardcore', 'Dirty Heel'];

export function followChance(styles: ReadonlyArray<WrestlingStyle>, calledOut: boolean): number {
  if (calledOut) return RIVAL.followCalledOut;
  return styles.some((s) => AGGRESSIVE.includes(s)) ? RIVAL.followAggressive : RIVAL.followOutside;
}
