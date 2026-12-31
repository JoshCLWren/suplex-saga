// Who the 64 wrestlers are in this career: 3D characters from the OpenGame Game Character Database, drawn at
// random from the ones the owner kept. Licence: https://github.com/opengamehq/game-character-database (use in a
// game is allowed; the files are not redistributed).
import { OPEN_POOL, PACKED_FIGHTER_POOL } from './openPool';
import { WRESTLER_TEMPLATES } from './roster';

export { OPEN_POOL };
const NAMES = new Map(OPEN_POOL.map(([id, name]) => [id, name]));

/** One character for every wrestler, no two alike. */
export function drawCast(random: () => number = Math.random): string[] {
  // Full-source proof fighters are explicit choices until the small curated game slice is ready.
  const left = PACKED_FIGHTER_POOL.map(([id]) => id);
  return Object.keys(WRESTLER_TEMPLATES).map(() => left.splice(Math.floor(random() * left.length), 1)[0]);
}

/** Gives each wrestler the body and name of the character drawn for him. */
export function applyCast(cast: readonly string[]): void {
  Object.values(WRESTLER_TEMPLATES).forEach((man, i) => {
    const model = cast[i];
    const name = NAMES.get(model);
    if (!name) return;
    man.name = name;
    man.appearance = { ...man.appearance, model };
  });
}

/** The cast with this man in this wrestler's place. Whoever had drawn him takes the one he replaces. */
export function castWith(cast: readonly string[], wrestlerId: string, model: string | undefined): string[] {
  const next = [...cast];
  const slot = Object.keys(WRESTLER_TEMPLATES).indexOf(wrestlerId);
  if (!model || slot < 0) return next;
  const other = next.indexOf(model);
  if (other >= 0) next[other] = next[slot];
  next[slot] = model;
  return next;
}
