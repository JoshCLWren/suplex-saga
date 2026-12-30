// Ring surface materials ported from the muse/match-craft-590 ring (PR #714):
// woven canvas, blue/white/red ropes with ties, gold trim and dark metal posts.
// Only materials live here. Projection, mat bounds, layers and the gym backdrop
// stay exactly as the merged real ring (tools/ring/render.entry.ts) defines them.
import { RING_MODEL, type RingLayer } from '../../src/scenes/three/ring3d';

/** Rope colours by height, lowest first: blue, cream white, red. */
export const ROPE_COLOURS = [0x2456a6, 0xf2ead8, 0xb3202c] as const;
export const ROPE_ROUGHNESS = 0.55;
/** Dark strap that ties the three ropes together on each side. */
export const ROPE_TIE = { colour: 0x22262e, roughness: 0.8 } as const;
/** Gold apron trim under the canvas border. */
export const GOLD_TRIM = { colour: 0xc9a227, roughness: 0.5, metalness: 0.4 } as const;
/** Cream trim across the top of each turnbuckle pad. */
export const PAD_TRIM = { colour: 0xf2ead8, roughness: 0.8 } as const;
/** Dark brushed steel for posts and caps; fasteners a shade lighter. */
export const STEEL = { colour: 0x3d434e, roughness: 0.35, metalness: 0.85 } as const;
export const FASTENER = { colour: 0x555b66, roughness: 0.45, metalness: 0.8 } as const;

export function ropeColour(height: number): number {
  const level = RING_MODEL.ropeHeights.indexOf(height as (typeof RING_MODEL.ropeHeights)[number]);
  if (level < 0) throw Error(`No rope colour for height ${height}`);
  return ROPE_COLOURS[level];
}

export interface RopeTie {
  layer: RingLayer;
  at: readonly [x: number, y: number, z: number];
  size: readonly [w: number, h: number, d: number];
}

/**
 * Three ties per side, at the same half-span fractions as the original ring,
 * spanning the full rope stack. Near ties ride the front layer with the near
 * ropes; the rest stay on the base layer with their ropes.
 */
export function ropeTies(): RopeTie[] {
  const { postX, postZ, ropeHeights } = RING_MODEL;
  const bottom = ropeHeights[0];
  const top = ropeHeights[ropeHeights.length - 1];
  const y = (bottom + top) / 2;
  const h = top - bottom;
  const ties: RopeTie[] = [];
  for (const f of [-0.5, 0, 0.5]) {
    ties.push({ layer: 'base', at: [f * postX, y, -postZ], size: [0.045, h, 0.03] });
    ties.push({ layer: 'front', at: [f * postX, y, postZ], size: [0.045, h, 0.03] });
    ties.push({ layer: 'base', at: [-postX, y, f * postZ], size: [0.03, h, 0.045] });
    ties.push({ layer: 'base', at: [postX, y, f * postZ], size: [0.03, h, 0.045] });
  }
  return ties;
}

/**
 * Subtle woven-canvas noise for the mat, generated so no painted art is
 * needed. Deterministic: same seed, same pixels, same asset hash.
 */
export function wovenCanvasPixels(size = 256): Uint8Array {
  // Blockwise weave: the original per-pixel noise tripled the static PNG size,
  // so the grain is quantized into 4px thread blocks that still read as woven
  // canvas once tiled, and compress like the flat mat they replace.
  const data = new Uint8Array(size * size * 4);
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const blocks = Math.ceil(size / 4);
  const grain = Array.from({ length: blocks * blocks }, () => Math.round((rand() - 0.5) * 2) * 2);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weave = (((x >> 1) + (y >> 1)) % 2 === 0 ? 3 : -3) + grain[(y >> 2) * blocks + (x >> 2)];
      const i = (y * size + x) * 4;
      data[i] = 150 + weave;
      data[i + 1] = 158 + weave;
      data[i + 2] = 170 + weave;
      data[i + 3] = 255;
    }
  }
  return data;
}
