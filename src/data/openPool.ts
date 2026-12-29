// The characters the owner kept, with where each one's picture sits on the face sheets. Imports nothing from the
// game, so anything may import it.
import pool from './openPool.json';

export const OPEN_POOL = pool as unknown as ReadonlyArray<readonly [id: string, name: string, cell: number]>;
