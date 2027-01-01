// Shared pre-bell catalogue eligibility: one ordinary standing native strike,
// never an invented animation or a special cheating path hidden in the list.
import type { MoveSpec } from '../../data/moves';
import type { MoveCatalogue } from '../../data/moveFile/catalogue';

export function readyOpeningStrikes(
  known: readonly MoveSpec[],
  catalogue: Pick<MoveCatalogue, 'get'>,
  whyNot: (move: MoveSpec) => string | null
): MoveSpec[] {
  return known.filter(
    (move) =>
      move.group === 'strike' && move.id !== 'low_blow' && catalogue.get(move.id)?.status === 'ready' && !whyNot(move)
  );
}

/** Social actions and the normal bell own page zero. The reserved command
 * panel already uses three columns; each attack page uses one row of moves
 * plus navigation, never an overflowing list obscuring the ring. */
export function openingStrikePage<T>(attacks: readonly T[], requested: number) {
  const perPage = 3;
  const pages = 1 + Math.ceil(attacks.length / perPage);
  const index = ((requested % pages) + pages) % pages;
  return {
    index,
    pages,
    entries: index === 0 ? [] : attacks.slice((index - 1) * perPage, index * perPage),
  };
}
