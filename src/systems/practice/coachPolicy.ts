import type { CoachScript, PracticeMoveId } from './challenge';

/** Use the actual move legality callback, not a second implementation of stamina or stance rules. */
export function coachAction(
  script: CoachScript,
  context: {
    down: boolean;
    legal(move: PracticeMoveId): boolean;
    recent: readonly PracticeMoveId[];
  }
): PracticeMoveId | 'rest' | 'getUp' {
  if (context.down) return 'getUp';
  const repetitions = (move: PracticeMoveId) => context.recent.filter((id) => id === move).length;
  const valid = script.moves.filter(context.legal);
  let best = valid[0];
  for (const move of valid) if (repetitions(move) < repetitions(best)) best = move;
  return best ?? 'rest';
}
