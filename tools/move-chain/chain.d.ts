export interface Move {
  version: number;
  clip: string;
}

export interface Position {
  label: string;
  note: string;
}

export interface Piece {
  id: string;
  move: string;
  from: string;
  to: string;
  frames: [number, number];
}

export interface Catalog {
  moves: Record<string, Move>;
  positions: Record<string, Position>;
  pieces: Piece[];
}

export interface ChainPiece {
  piece: string;
  move: string;
  version: number;
  frames: [number, number];
}

export interface Chain {
  name: string;
  pieces: ChainPiece[];
  positions: string[];
}

export function leaving(catalog: Catalog, position: string): Piece[];
export function startPositions(catalog: Catalog): string[];
export function endPosition(catalog: Catalog, chain: string[]): string | null;
export function compatible(catalog: Catalog, chain: string[]): boolean;
export function candidates(catalog: Catalog, chain: string[]): string[];
export function departureCounts(catalog: Catalog): Record<string, number>;
export function exportChain(name: string, catalog: Catalog, chain: string[]): Chain;
export function validates(schema: unknown, value: unknown): boolean;
export function validExport(schema: unknown, catalog: Catalog, value: unknown): boolean;
