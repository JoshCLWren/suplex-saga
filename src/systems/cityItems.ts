// Drinks and salts used between matches (owner, December 27, #182): health on the map, never in the ring.
import type { InventoryState } from '../types';

export type CityItem = 'electrolyte' | 'protein_shake' | 'smelling_salts';

/** Share of full health each one gives back. */
export const CITY_HEAL: Record<CityItem, number> = { electrolyte: 0.25, protein_shake: 0.3, smelling_salts: 0.5 };

/** Cheapest first, so the salts are the last to go. */
export function nextCityItem(inventory: InventoryState): CityItem | null {
  return (Object.keys(CITY_HEAL) as CityItem[]).find((id) => inventory[id] > 0) ?? null;
}

/** Spends one item and returns the new health. Nothing is spent at full health or when he is out. */
export function useCityItem(
  inventory: InventoryState,
  hp: number,
  maxHp: number
): { item: CityItem; hp: number } | null {
  const item = nextCityItem(inventory);
  if (!item || hp <= 0 || hp >= maxHp) return null;
  inventory[item] -= 1;
  return { item, hp: Math.min(maxHp, hp + Math.round(maxHp * CITY_HEAL[item])) };
}
