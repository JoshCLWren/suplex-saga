// Moves built in 3D that were never in the 2D move library.
// Their keys and rules come from the nearest existing library move.
import { BASE_MOVES } from './library';
import type { MoveSpec } from './format';

function copyOf(id: string): MoveSpec {
  const source = BASE_MOVES.find((m) => m.id === id);
  if (!source) throw new Error(`No base move ${id}`);
  return {
    ...source,
    rules: { ...source.rules, foe: [...source.rules.foe] },
    keys: source.keys.map((k) => ({ ...k, a: { ...k.a }, d: { ...k.d } })),
  };
}

const verticalSuplex = copyOf('snap_suplex');
verticalSuplex.id = 'vertical_suplex';
verticalSuplex.name = 'Vertical Suplex';
verticalSuplex.rules = { ...verticalSuplex.rules, stamina: 20, momentum: 5, power: 1.2, foeHealthMax: 90 };

const kneelingSideSlam = copyOf('sidewalk_slam');
kneelingSideSlam.id = 'kneeling_side_slam';
kneelingSideSlam.name = 'Kneeling Side Slam';

export const THREE_D_ONLY_MOVES: readonly MoveSpec[] = [verticalSuplex, kneelingSideSlam];
