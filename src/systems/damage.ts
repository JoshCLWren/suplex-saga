// What one blow is worth before luck: the move against the man's toughness, and what the styles do to it.
import { HIT } from '../scenes/battle/tuning';

/** The most a rival's style can multiply his damage. Rookies get a gentler time. */
export function rivalStyleCap(level: number): number {
  const { rookie, second, other } = HIT.rivalEdgeCap;
  return level <= 1 ? rookie : level === 2 ? second : other;
}

export function rawDamage(stat: number, power: number, def: number): number {
  return Math.max(HIT.floor, stat * power - def * HIT.defShare);
}

/**
 * The style chart as it applies to a blow. A rival never gets more than the cap, and your resisted blow
 * never loses more than the mirror of it (#226). Only plain strikes can be shrugged off completely, so no
 * match can get stuck.
 */
export function styleMultiplier(chart: number, blow: { rival: boolean; plainStrike: boolean; level: number }): number {
  const cap = rivalStyleCap(blow.level);
  if (chart === 0) return blow.plainStrike ? 0 : HIT.resistedMult;
  return blow.rival ? Math.min(chart, cap) : Math.max(chart, 1 / cap);
}

/** What the chart calls barely felt is not, once it has been raised for you. */
export function feltLabel(label: string | undefined, chart: number, mult: number): string | undefined {
  const barely = HIT.resistedMult;
  return chart > 0 && chart <= barely && mult > barely ? 'HE TOOK IT WELL' : label;
}
