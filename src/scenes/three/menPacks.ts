// The wrestlers' models, four to a file: a claude.ai page version holds at most 512 files. tools/roster/pack.py
// writes the packs, in the order of the pool.
import { PACKED_POOL } from '../../data/openPool';
import { sourceQualityModel } from '../../data/sourceQualityModels';

export const MEN_PER_PACK = 4;
const asked = new Map<number, Promise<ArrayBuffer>>();

export const packUrl = (pack: number): string => `assets/3d/packs/men${pack}.bin`;

// Retry a failed transfer once, before a wrestler's sheet is marked unavailable.
async function fetchModelBytes(url: string, tries = 2): Promise<ArrayBuffer> {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} ${url}`);
    return await response.arrayBuffer();
  } catch (error) {
    if (tries <= 1) throw error;
    return fetchModelBytes(url, tries - 1);
  }
}

/** The .glb of one man, cut out of his pack. */
export async function manBytes(model: string): Promise<ArrayBuffer> {
  const full = sourceQualityModel(model);
  if (full) {
    // loadMen caches the parsed model; do not also retain a second copy of these large raw files.
    return fetchModelBytes(full.model);
  }
  const at = PACKED_POOL.findIndex(([id]) => id === model);
  if (at < 0) throw new Error(`${model} is not in the pool`);
  const pack = Math.floor(at / MEN_PER_PACK);
  let waiting = asked.get(pack);
  if (!waiting) {
    waiting = fetchModelBytes(packUrl(pack));
    asked.set(pack, waiting);
    // a dropped connection must not leave four men as stand-ins for good
    waiting.catch(() => asked.delete(pack));
  }
  const data = await waiting;
  const headLength = new DataView(data).getUint32(0, true);
  const files: [string, number][] = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, headLength)));
  let start = 4 + headLength;
  for (const [name, size] of files) {
    if (name === model) return data.slice(start, start + size);
    start += size;
  }
  throw new Error(`${model} is not in ${packUrl(pack)}`);
}
