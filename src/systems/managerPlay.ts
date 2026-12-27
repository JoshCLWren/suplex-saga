/** What a manager does for his man during a match. He picks his own moment (owner ruling, December 25). */
export type ManagerPlay = 'pep' | 'distract' | 'knux' | 'trip';

export const MANAGER_PLAY = {
  /** Nobody interferes before the match has got going. */
  fromTurn: 3,
  pepStamina: 25,
  pepMomentum: 10,
  /** He only bothers with a speech when his man is below this much of his stamina. */
  pepBelow: 0.7,
  knuxPower: 2.2,
  knuxStamina: 10,
  /** What his cheap shot on the floor takes out of the other man. */
  tripStamina: 20,
} as const;

/** Chance on each of his man's turns. The shady ones distract and pass weapons; the coach talks. */
const HABITS: Record<string, Record<'pep' | 'distract' | 'knux', number>> = {
  eddie_vane: { knux: 0.05, distract: 0.14, pep: 0.1 },
  coach_kowal: { knux: 0, distract: 0.04, pep: 0.24 },
  viper_vance: { knux: 0.14, distract: 0.2, pep: 0.06 },
  glamour_gus: { knux: 0.07, distract: 0.14, pep: 0.14 },
};

export interface ManagerChance {
  turn: number;
  staminaRatio: number;
  /** One pair of knuckles a match, and no point passing them where nothing is illegal or cannot be swung. */
  knuxSpent: boolean;
  /** Is there a referee whose back is worth turning? */
  refereed: boolean;
  /** Are his man and the other one both on the floor, where the referee cannot see? */
  floored: boolean;
}

export function managerPlay(managerId: string, now: ManagerChance, roll: number): ManagerPlay | null {
  const habit = HABITS[managerId];
  if (!habit || now.turn < MANAGER_PLAY.fromTurn) return null;
  // out there the shady ones do it themselves; a man who passes knuckles is not above a kick
  if (now.floored) return habit.knux > 0 && roll < habit.distract ? 'trip' : null;
  const open: Record<'pep' | 'distract' | 'knux', boolean> = {
    knux: !now.knuxSpent,
    distract: now.refereed,
    pep: now.staminaRatio < MANAGER_PLAY.pepBelow,
  };
  let left = roll;
  for (const play of ['knux', 'distract', 'pep'] as const) {
    if (!open[play]) continue;
    if (left < habit[play]) return play;
    left -= habit[play];
  }
  return null;
}
