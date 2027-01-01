// Keep practice outcomes deterministic without reseeding or consuming the cosmetic random stream.
export const PRACTICE_CHANCE_THRESHOLD = 0.5;
export function gameplayChance(practice: boolean, probability: number, random: () => number = Math.random): boolean {
  return practice ? probability >= PRACTICE_CHANCE_THRESHOLD : random() < probability;
}
