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
  origin?: string;
  pieces: ChainPiece[];
  positions: string[];
}

export function leaving(catalog: Catalog, position: string): Piece[];
export function startPositions(catalog: Catalog): string[];
export function endPosition(catalog: Catalog, chain: string[]): string | null;
export function compatible(catalog: Catalog, chain: string[]): boolean;
export function candidates(catalog: Catalog, chain: string[]): string[];
export function builtMoves(catalog: Catalog): string[];
export function piecesOfMove(catalog: Catalog, move: string): string[];
export function loadMove(catalog: Catalog, move: string): { origin: string; chain: string[] } | null;
export function removeAt(catalog: Catalog, chain: string[], at: number): { chain: string[]; dropped: string[] };
export function swapOptions(catalog: Catalog, chain: string[], at: number): string[];
export function swapAt(catalog: Catalog, chain: string[], at: number, id: string): string[] | null;
export function insertOptions(catalog: Catalog, chain: string[], at: number): string[];
export function insertAt(catalog: Catalog, chain: string[], at: number, id: string): string[] | null;
export function departureCounts(catalog: Catalog): Record<string, number>;
export function exportChain(name: string, catalog: Catalog, chain: string[], origin?: string | null): Chain;
export function validates(schema: unknown, value: unknown): boolean;
export function validExport(schema: unknown, catalog: Catalog, value: unknown): boolean;
