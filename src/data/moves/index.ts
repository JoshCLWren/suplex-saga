import { matchFiles, matchSpec } from '../moveFile/catalogue';
import { retiredMove } from '../moveFile/retired';
import cuts from './cuts.json';
import edits from './edits.json';
import { moveId, type Loop, type MoveKey, type MoveRules, type MoveSpec } from './format';
import { BASE_MOVES } from './library';
import { THREE_D_ONLY_MOVES } from './threeDOnly';
import { REAL_MAT } from './real/mat';
import { REAL_SLAMS } from './real/slams';
import { REAL_STRIKES } from './real/strikes';

export * from './format';

/** Parts of a pose that can go behind the other man, drawn as loops in the move editor. */
export const CUTS = cuts as unknown as Partial<Record<string, Loop[]>>;

/** The loops a tucked man is drawn with: the step's own, or else the ones for his pose. */
export const loopsOf = (b: { p: string; cut?: Loop[] }): Loop[] => b.cut ?? CUTS[b.p] ?? [];

/** Names one cut picture, so steps that are cut alike share it. */
export const cutId = (pose: string, loops: Loop[]): string => `${pose}:${JSON.stringify(loops)}`;

/** What the move editor saves: the whole animation and the whole rule set of one move. */
type MoveEdit = { keys?: MoveKey[]; rules?: MoveRules; note?: string; savedAt?: string };
export const EDITS = edits as unknown as Record<string, MoveEdit>;
const REAL: Record<string, MoveKey[]> = { ...REAL_STRIKES, ...REAL_SLAMS, ...REAL_MAT };

/** Every move as it was before anything saved in the editor. */
export const ORIGINALS: ReadonlyMap<string, MoveSpec> = new Map(
  [...BASE_MOVES, ...THREE_D_ONLY_MOVES].map((m) => [m.id, { ...m, keys: REAL[m.id] ?? m.keys }])
);

/** Every move in the game, with the changes saved in the move editor laid over the originals. */
export const MOVES: ReadonlyMap<string, MoveSpec> = new Map(
  [...ORIGINALS.values()].map((m) => {
    const edit = EDITS[m.id];
    return [m.id, { ...m, keys: edit?.keys ?? m.keys, rules: { ...m.rules, ...edit?.rules } }];
  })
);

/** Finds a move by name. A variant such as "Master Kendo Stick" uses the move it is named after. */
/** Old names still in saved games. */
const RENAMED: Record<string, string> = { 'Snap Jab Combo': 'Quick Jabs' };

export function findMove(name: string): MoveSpec | undefined {
  if (retiredMove(name)) return undefined;
  const file = matchFiles.get(name) ?? [...matchFiles.all()].find((m) => m.name.toLowerCase() === name.toLowerCase());
  if (file) return matchSpec(file);
  if (RENAMED[name]) return findMove(RENAMED[name]);
  const n = name.toLowerCase();
  // the name shown, then the id: a renamed move keeps the id it had before
  const exact = [...MOVES.values()].find((m) => m.name.toLowerCase() === n) ?? MOVES.get(moveId(name));
  if (exact) {
    const replacement = matchFiles.get(exact.id);
    return replacement ? matchSpec(replacement) : exact;
  }
  const variant = [...MOVES.values()]
    .filter((m) => n.includes(m.name.toLowerCase()))
    .sort((a, b) => b.name.length - a.name.length)[0];
  const replacement = variant && matchFiles.get(variant.id);
  return replacement ? matchSpec(replacement) : variant;
}

export function getMove(name: string): MoveSpec {
  const found = findMove(name) ?? MOVES.get(/suplex/i.test(name) ? 'snap_suplex' : 'quick_jabs');
  if (!found) throw new Error(`No move called ${name}`);
  return found;
}

/** Moves every wrestler knows, so there is something to do wherever the other man is. */
export const COMMON_MOVES = [
  'Body Kick',
  'Forearm to the Back',
  'Roll-Up',
  'Stomp',
  'Elbow Drop',
  'Leg Drop',
  'Camel Clutch',
  'Shove Him Off',
  'Superplex',
] as const;
