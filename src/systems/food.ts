/** Food pulled off the supermarket shelves and thrown. Cells match `assets/sprites/doll/food.webp`: whole, then burst. */
export const FOOD = [
  { name: 'watermelon', power: 1.5, size: 0.3 },
  { name: 'sack of flour', power: 1.3, size: 0.32 },
  { name: 'can of soup', power: 1.4, size: 0.16 },
  { name: 'frozen turkey', power: 1.7, size: 0.32 },
  { name: 'jug of milk', power: 1.2, size: 0.24 },
  { name: 'loaf of bread', power: 0.6, size: 0.3 },
  { name: 'box of cereal', power: 0.6, size: 0.26 },
  { name: 'pineapple', power: 1.5, size: 0.28 },
] as const;

export const FOOD_STAMINA = 8;
export const FOOD_HIT_CHANCE = 0.8;
/** The burst pictures follow the eight whole ones. */
export const FOOD_SPLAT = FOOD.length;

export function pickFood(roll: number): number {
  return Math.min(FOOD.length - 1, Math.floor(roll * FOOD.length));
}

/** Odds a man on his feet slips and blows his move, for each piece of food lying on the floor (owner, December 26). */
export const SLIP_PER_ITEM = 0.05;
export const SLIP_MAX = 0.35;

export function slipChance(onFloor: number): number {
  return Math.min(SLIP_MAX, Math.max(0, onFloor) * SLIP_PER_ITEM);
}
