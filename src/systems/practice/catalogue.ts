import type { PracticeChallenge } from './challenge';

const strikes = ['quick_jabs', 'knife_edge_chop', 'body_kick', 'heavy_forearm', 'iron_forearm'] as const;
const throws = ['sidewalk_slam', 'gutwrench_throw', 'iron_spinebuster', 'northern_lights'] as const;

// Caps and targets are authored challenge data; normal move prices, damage and odds are not replaced.
export const PRACTICE_CHALLENGES: readonly PracticeChallenge[] = [
  {
    id: 'jab_and_move',
    title: 'Jab and move',
    allowedMoves: strikes,
    exchangeCap: 12,
    phases: [
      {
        id: 'variety',
        coachSays: 'Show me three different strikes. Start with a quick jab.',
        suggest: strikes.slice(0, 3),
        objective: { kind: 'landDistinct', moves: strikes.slice(0, 3), count: 3 },
      },
      {
        id: 'pressure',
        coachSays: 'Good variety. Now land another clean strike and bring my training meter to 70%.',
        suggest: strikes,
        objective: { kind: 'dealDamage', coachHpRatioAtMost: 0.7 },
      },
    ],
  },
  {
    id: 'take_him_down',
    title: 'Take him down',
    allowedMoves: [...strikes, ...throws],
    exchangeCap: 12,
    phases: [
      {
        id: 'soften',
        coachSays: 'Start with two different clean strikes to set up a throw.',
        suggest: strikes,
        objective: { kind: 'landDistinct', moves: strikes, count: 2 },
      },
      {
        id: 'throw',
        coachSays: 'Now try a legal throw. Support the lift and bring me to the mat.',
        suggest: throws,
        objective: { kind: 'knockDown', count: 1, by: throws },
      },
    ],
  },
  {
    id: 'weather_the_storm',
    title: 'Forearm clinic',
    allowedMoves: strikes,
    exchangeCap: 8,
    phases: [
      {
        id: 'setup',
        coachSays: 'Show me a clean chop and a body kick. Watch the difference in the contact.',
        suggest: ['knife_edge_chop', 'body_kick'],
        objective: { kind: 'landDistinct', moves: ['knife_edge_chop', 'body_kick'], count: 2 },
      },
      {
        id: 'answer',
        coachSays: 'Now use the Heavy Forearm. Let the arm, not the fist, make the contact.',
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
