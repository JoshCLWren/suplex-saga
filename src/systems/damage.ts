// What one blow is worth before luck: the move against the man's toughness, and what the styles do to it.

/** The most a rival's style can multiply his damage. Rookies get a gentler time. */
export function rivalStyleCap(level: number): number {
  return level <= 1 ? 1.45 : level === 2 ? 1.55 : 2;
}

export function rawDamage(stat: number, power: number, def: number): number {
  return Math.max(8, stat * power - def * 0.45);
}

/**
 * The style chart as it applies to a blow. A rival never gets more than the cap, and your resisted blow
 * never loses more than the mirror of it (#226). Only plain strikes can be shrugged off completely, so no
 * match can get stuck.
 */
export function styleMultiplier(chart: number, blow: { rival: boolean; plainStrike: boolean; level: number }): number {
  const cap = rivalStyleCap(blow.level);
  if (chart === 0) return blow.plainStrike ? 0 : 0.25;
  return blow.rival ? Math.min(chart, cap) : Math.max(chart, 1 / cap);
}
