export interface Position {
  A: string;
  B: string;
  relation: string;
}

export interface CatalogEntry {
  start: Position;
  end: Position;
  version: number | null;
  clip?: string;
}

export type Catalog = Record<string, CatalogEntry>;
export interface Chain {
  name: string;
  moves: { id: string; version: number }[];
  positions: Position[];
}

export function matches(a: Position, b: Position): boolean;
export function playable(catalog: Catalog, id: string): boolean;
export function compatible(catalog: Catalog, moves: string[]): boolean;
export function candidates(catalog: Catalog, moves: string[]): string[];
export function exportChain(name: string, catalog: Catalog, moves: string[]): Chain;
export function validates(schema: unknown, value: unknown): boolean;
export function validExport(schema: unknown, catalog: Catalog, value: unknown): boolean;
