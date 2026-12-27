/** A price you cannot meet, with how much more you need (#149). */
export function shortBy(price: number, cash: number): string {
  return `$${price}, you're $${price - cash} short`;
}
