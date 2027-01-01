import type { PracticeChallenge } from './challenge';

const strikes = ['quick_jabs', 'knife_edge_chop', 'body_kick', 'heavy_forearm', 'iron_forearm'] as const;
const throws = ['sidewalk_slam', 'gutwrench_throw', 'iron_spinebuster', 'northern_lights'] as const;
const coach = { moves: ['quick_jabs', 'knife_edge_chop', 'body_kick'] };

// Caps and targets are authored challenge data; normal move prices, damage and odds are not replaced.
export const PRACTICE_CHALLENGES: readonly PracticeChallenge[] = [
  {
    id: 'jab_and_move',
    title: 'Jab and move',
    allowedMoves: strikes,
    coach,
    exchangeCap: 12,
    phases: [
      {
        id: 'variety',
        coachSays: 'Land three different strikes. Do not let me read your next move.',
        suggest: strikes.slice(0, 3),
        objective: { kind: 'landDistinct', moves: strikes.slice(0, 3), count: 3 },
      },
      {
        id: 'pressure',
        coachSays: 'Keep the pressure on. Get my health to 70%.',
        suggest: strikes,
        objective: { kind: 'dealDamage', coachHpRatioAtMost: 0.7 },
      },
    ],
  },
  {
    id: 'take_him_down',
    title: 'Take him down',
    allowedMoves: [...strikes, ...throws],
    coach,
    exchangeCap: 12,
    phases: [
      {
        id: 'soften',
        coachSays: 'Soften me up with two different strikes.',
        suggest: strikes,
        objective: { kind: 'landDistinct', moves: strikes, count: 2 },
      },
      {
        id: 'throw',
        coachSays: 'Use a legal throw once I am weakened. Put me on the mat.',
        suggest: throws,
        objective: { kind: 'knockDown', count: 1, by: throws },
      },
    ],
  },
  {
    id: 'weather_the_storm',
    title: 'Weather the storm',
    allowedMoves: strikes,
    coach,
    exchangeCap: 8,
    phases: [
      {
        id: 'survive',
        coachSays: 'Keep at least 40% health through three exchanges.',
        suggest: [],
        objective: { kind: 'surviveExchanges', exchanges: 3, heroHpRatioAtLeast: 0.4 },
      },
      {
        id: 'answer',
        coachSays: 'Now answer with a forearm.',
        suggest: ['heavy_forearm'],
        objective: { kind: 'land', move: 'heavy_forearm', count: 1 },
      },
    ],
  },
];

export function practiceChallengeAt(
  matchCount: number,
  valid: (challenge: PracticeChallenge) => boolean
): PracticeChallenge | undefined {
  if (!Number.isInteger(matchCount) || matchCount < 0) return;
  const preferred = PRACTICE_CHALLENGES[matchCount % PRACTICE_CHALLENGES.length];
  return valid(preferred) ? preferred : PRACTICE_CHALLENGES.find(valid);
}
