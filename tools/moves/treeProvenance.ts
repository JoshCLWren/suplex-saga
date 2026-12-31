/** Wrestling-specific provenance sidecar. Generic expansion does not infer body field ownership. */
import { manFields, type Man } from '../../src/data/moveFile/body';
import type { Result } from '../../src/data/moveFile/move';
import type { KeyOrigin } from '../choreography/timeline';
import type { MaterializationCounts } from '../choreography/materialization';
import type { MoveLibrary, MoveTree } from './treeSpec';

export type FieldOwner = { field: keyof Man; definition: string };
export type PairOwners = { attacker: FieldOwner[]; defender: FieldOwner[] };
export type DefinitionSource = { kind: 'tree' } | { kind: 'library'; index: number };
export type DefinitionOrigin = { kind: 'pose' | 'segment'; id: string; source: DefinitionSource };
export type ResolvedOrigin = { id: string; seconds: number; origin: KeyOrigin; owners: PairOwners };
export type MoveTreeProvenance = {
  definitions: DefinitionOrigin[];
  results: { id: Result['id']; keys: ResolvedOrigin[] }[];
  work: MaterializationCounts;
};

function isManField(key: string): key is keyof Man {
  return Object.hasOwn(manFields, key);
}
/** Every field, including tagged targets and complete hands, belongs to the last explicit atomic provider. */
export function originalOwners(id: string): PairOwners {
  const fields = Object.keys(manFields).filter(isManField);
  const forRole = () => fields.map((field) => ({ field, definition: id }));
  return { attacker: forRole(), defender: forRole() };
}

export function inheritOwners(
  base: PairOwners,
  id: string,
  attacker?: Partial<Man>,
  defender?: Partial<Man>
): PairOwners {
  const update = (owners: FieldOwner[], patch?: Partial<Man>) =>
    owners.map(({ field, definition }) => ({
      field,
      definition: patch && Object.hasOwn(patch, field) ? id : definition,
    }));
  return { attacker: update(base.attacker, attacker), defender: update(base.defender, defender) };
}

export function definitionOrigins(tree: MoveTree, libraries: readonly MoveLibrary[]): DefinitionOrigin[] {
  const rows = (doc: MoveTree | MoveLibrary, source: DefinitionSource): DefinitionOrigin[] => [
    ...doc.poses.map(({ id }): DefinitionOrigin => ({ kind: 'pose', id, source: { ...source } })),
    ...doc.segments.map(({ id }): DefinitionOrigin => ({ kind: 'segment', id, source: { ...source } })),
  ];
  return [
    ...rows(tree, { kind: 'tree' }),
    ...libraries.flatMap((lib, index) => rows(lib, { kind: 'library', index })),
  ].sort((a, b) => (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
