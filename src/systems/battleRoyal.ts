/** A battle royal: everybody starts in the ring, every man for himself, out only over the top rope. */
export const ROYAL = {
  men: 10,
  /** How often, between turns, two of the other men try to settle it at the ropes. */
  tryChance: 0.75,
  outChance: 0.6,
  /** How often somebody joins in when a man is being heaved out, and how often he helps rather than saves. */
  joinInChance: 0.45,
  assistShare: 0.6,
  assistBonus: 0.3,
  healthShare: 0.7,
  staminaShare: 0.8,
  /** Once you are out there is nothing to do but watch, so fewer of them hang on. */
  outChanceWatching: 0.8,
} as const;

type Rand = () => number;

export interface RopesTry<T> {
  thrower: T;
  victim: T;
  out: boolean;
}

/** What the men you are not fighting do to each other between turns. */
export function otherMenFight<T>(others: readonly T[], rand: Rand = Math.random): RopesTry<T> | null {
  if (others.length < 2 || rand() >= ROYAL.tryChance) return null;
  return ropesTry(others, ROYAL.outChance, rand);
}

/** Two of these men go to the ropes. Needs at least two. */
export function ropesTry<T>(others: readonly T[], outChance: number, rand: Rand = Math.random): RopesTry<T> {
  const pick = Math.floor(rand() * others.length);
  const next = (pick + 1 + Math.floor(rand() * (others.length - 1))) % others.length;
  return { thrower: others[pick], victim: others[next], out: rand() < outChance };
}

/** Whether one of the others joins in on a throw, and on whose side. */
export function whoJoinsIn<T>(others: readonly T[], rand: Rand = Math.random): { man: T; assists: boolean } | null {
  if (others.length === 0 || rand() >= ROYAL.joinInChance) return null;
  return { man: others[Math.floor(rand() * others.length)], assists: rand() < ROYAL.assistShare };
}
