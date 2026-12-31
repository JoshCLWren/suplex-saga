// Ring surface materials ported from the muse/match-craft-590 ring (PR #714):
// woven canvas, blue/white/red ropes with ties, gold trim and dark metal posts.
// Only materials live here. Projection, mat bounds, layers and the gym backdrop
// stay exactly as the merged real ring (tools/ring/render.entry.ts) defines them.
import { RING_MODEL, type RingLayer } from '../../src/scenes/three/ring3d';

import { GYM } from '../../src/data/arenaFile/gym';
import { rgb } from '../../src/data/arenaFile/arena';

const m = GYM.materials;
const ropes = m.ropes;
/** Rope colours by height, lowest first. */
export const ROPE_COLOURS: readonly [number, number, number] = [rgb(ropes.bottom), rgb(ropes.middle), rgb(ropes.top)];
export const ROPE_ROUGHNESS = ropes.roughness;
export const ROPE_TIE = { colour: rgb(m.ropeTie.colour), roughness: m.ropeTie.roughness };
export const GOLD_TRIM = {
  colour: rgb(m.goldTrim.colour),
  roughness: m.goldTrim.roughness,
  metalness: m.goldTrim.metalness,
};
export const PAD_TRIM = { colour: rgb(m.padTrim.colour), roughness: m.padTrim.roughness };
export const STEEL = { colour: rgb(m.steel.colour), roughness: m.steel.roughness, metalness: m.steel.metalness };
export const FASTENER = {
  colour: rgb(m.fastener.colour),
  roughness: m.fastener.roughness,
  metalness: m.fastener.metalness,
};

export function ropeColour(height: number): number {
  const level = RING_MODEL.ropeHeights.findIndex((h) => h === height);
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
  const { fractions, width, depth } = GYM.details.ties;
  for (const f of fractions) {
    ties.push({ layer: 'base', at: [f * postX, y, -postZ], size: [width, h, depth] });
    ties.push({ layer: 'front', at: [f * postX, y, postZ], size: [width, h, depth] });
    ties.push({ layer: 'base', at: [-postX, y, f * postZ], size: [depth, h, width] });
    ties.push({ layer: 'base', at: [postX, y, f * postZ], size: [depth, h, width] });
  }
  return ties;
}

/**
 * Subtle woven-canvas noise for the mat, generated so no painted art is
 * needed. Deterministic: same seed, same pixels, same asset hash.
 */
export function wovenCanvasPixels(size = GYM.materials.canvas.size): Uint8Array<ArrayBuffer> {
  // Blockwise weave: the original per-pixel noise tripled the static PNG size,
  // so the grain is quantized into 4px thread blocks that still read as woven
  // canvas once tiled, and compress like the flat mat they replace.
  const data = new Uint8Array(size * size * 4);
  const { threadSize, base, alternatingAmplitude, grainAmplitude } = m.canvas;
  let seed = m.canvas.seed;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const blocks = Math.ceil(size / threadSize);
  const grain = Array.from({ length: blocks * blocks }, () => Math.round((rand() - 0.5) * 2) * grainAmplitude);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weave =
        ((Math.floor(x / (threadSize / 2)) + Math.floor(y / (threadSize / 2))) % 2 === 0
          ? alternatingAmplitude
          : -alternatingAmplitude) + grain[Math.floor(y / threadSize) * blocks + Math.floor(x / threadSize)];
      const i = (y * size + x) * 4;
      data[i] = base.red + weave;
      data[i + 1] = base.green + weave;
      data[i + 2] = base.blue + weave;
      data[i + 3] = 255;
    }
  }
  return data;
}
