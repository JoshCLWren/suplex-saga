// A loud fan is not a wrestler: you beat him at something that is not a match, and you pick how to take it.
import type { SaveData, WrestlerState } from '../types';

export type ContestId = 'arm_wrestle' | 'punch' | 'strength' | 'talk';

interface Contest {
  id: ContestId;
  label: string;
  /** What your man has that decides it, said on the button. */
  uses: string;
  won: string;
  lost: string;
  /** Your man against an ordinary man of his level: 1 is ordinary. */
  edge: (w: WrestlerState) => number;
}

const ordinary = (base: number, perLevel: number, level: number): number => base + perLevel * (level - 1);

export const CONTESTS: Contest[] = [
  {
    id: 'arm_wrestle',
    label: 'Arm wrestle him',
    uses: 'Grapple',
    won: 'Ow! Okay, okay! My arm! You are not faking THAT.',
    lost: 'HA! I put you down! Fake, fake, FAKE!',
    edge: (w) => w.grapple / ordinary(25, 5, w.level),
  },
  {
    id: 'punch',
    label: 'Take his best punch',
    uses: 'Defense',
    won: 'My hand! What is your face made of?',
    lost: 'You went DOWN! I hit a wrestler and he went down!',
    edge: (w) => w.def / ordinary(14, 2.5, w.level),
  },
  {
    id: 'strength',
    label: 'Lift something heavy',
    uses: 'Health',
    won: 'You picked up the whole bench. With me on it.',
    lost: "Can't even lift it! My grandma could lift that!",
    edge: (w) => w.maxHp / ordinary(150, 24, w.level),
  },
  {
    id: 'talk',
    label: 'Talk him down',
    uses: 'Popularity',
    won: 'Huh. I never thought about it that way. You guys work hard.',
    lost: 'Blah blah blah. Nobody even knows who you are!',
    edge: () => 1,
  },
];

export const WIN_POPULARITY = 10;
export const LOSS_POPULARITY = 12;
export const SIDE_BET = 20;
const LEAN = 8;

export function contestOdds(id: ContestId, man: WrestlerState, popularity: number): number {
  const chance = id === 'talk' ? 0.35 + popularity / 200 : 0.6 + (CONTESTS.find((c) => c.id === id)!.edge(man) - 1);
  return Math.max(0.2, Math.min(0.9, chance));
}

/** One contest between booked matches: after that the street has seen it. */
export const fanContestOpen = (data: SaveData): boolean => data.fanContestAtMatch !== (data.totalWorldMatches ?? 0);

export interface ContestResult {
  id: ContestId;
  won: boolean;
}

/** Null when there is no man to send in, or the crowd has already had its show. */
export function playContest(data: SaveData, id: ContestId, roll: number = Math.random()): ContestResult | null {
  const man = data.wrestlers[data.rosterIds[0]];
  if (!man || !fanContestOpen(data)) return null;
  const won = roll < contestOdds(id, man, data.popularity);
  data.fanContestAtMatch = data.totalWorldMatches ?? 0;
  data.popularity = Math.max(0, data.popularity + (won ? WIN_POPULARITY : -LOSS_POPULARITY));
  return { id, won };
}

export interface Manner {
  nice: boolean;
  label: string;
  /** Positive is face, negative is heel. */
  morality: number;
  cash: number;
  news: string;
}

/** How you can take the result, nice first. */
export function manners(won: boolean, fan: string): Manner[] {
  return won
    ? [
        {
          nice: true,
          label: 'Shake his hand',
          morality: LEAN,
          cash: 0,
          news: `Shook hands with ${fan} after beating him`,
        },
        {
          nice: false,
          label: `Rub it in and take his $${SIDE_BET}`,
          morality: -LEAN,
          cash: SIDE_BET,
          news: `Rubbed it in and took ${fan}'s money`,
        },
      ]
    : [
        { nice: true, label: 'Say he got you', morality: LEAN, cash: 0, news: `Told ${fan} he won fair` },
        { nice: false, label: 'Call him a cheat', morality: -LEAN, cash: 0, news: `Called ${fan} a cheat` },
      ];
}
