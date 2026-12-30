// Packed character order is part of the asset format. Source-quality fighters have their own files.
import pool from './openPool.json';
import { SOURCE_QUALITY_MODELS } from './sourceQualityModels';

export type PoolRow = readonly [id: string, name: string, cell: number];
export const PACKED_POOL = pool as unknown as ReadonlyArray<PoolRow>;

const packedIds = new Set(PACKED_POOL.map(([id]) => id));

// A high-resolution override of a packed fighter retains his original row/cell and identity.
export const OPEN_POOL: ReadonlyArray<PoolRow> = [
  ...PACKED_POOL,
  ...SOURCE_QUALITY_MODELS.filter(({ id }) => !packedIds.has(id)).map(({ id, name, cell }): PoolRow => [
    id,
    name,
    cell,
  ]),
];
