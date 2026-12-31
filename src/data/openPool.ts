// Packed character order is part of the asset format. Source-quality fighters have their own files.
import pool from './openPool.json';
import { isNpcModel } from './npcRoles';
import { SOURCE_QUALITY_MODELS } from './sourceQualityModels';

export type PoolRow = readonly [id: string, name: string, cell: number];
export const PACKED_POOL: readonly PoolRow[] = pool.map((row): PoolRow => {
  const [id, name, cell] = row;
  if (row.length !== 3 || typeof id !== 'string' || typeof name !== 'string' || typeof cell !== 'number')
    throw Error('Invalid packed model index row.');
  return [id, name, cell];
});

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

/** Packed order remains the binary asset index; role reservations only affect fighter choices. */
export const fighterPool = (rows: readonly PoolRow[]): readonly PoolRow[] => rows.filter(([id]) => !isNpcModel(id));
export const PACKED_FIGHTER_POOL = fighterPool(PACKED_POOL);
export const OPEN_FIGHTER_POOL = fighterPool(OPEN_POOL);
