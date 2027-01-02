import type Phaser from 'phaser';
import { RING_ART, RING_MODEL, ringProjection } from '../three/ring3d';

// A cheap, once-per-texture venue extension. It contains only wall/ceiling/floor
// samples from the existing ring art, never a second mat/ropes/posts.
const PADDING = 2;
const CELLS = PADDING * 2 + 1;
const DOWNSAMPLE = 4;

export function gymBackdropPlacement(base: { left: number; top: number; width: number; height: number }) {
  return {
    x: base.left + base.width / 2,
    y: base.top + base.height / 2,
    width: base.width * CELLS,
    height: base.height * CELLS,
  };
}

export function createGymBackdrop(
  bout: Pick<Phaser.Scene, 'textures' | 'add'>,
  baseKey = RING_ART.base.key
): Phaser.GameObjects.Image | undefined {
  const key = baseKey + '_venue_extension';
  if (!bout.textures.exists(key)) {
    const source = bout.textures.get(baseKey).getSourceImage();
    if (!(source instanceof HTMLImageElement || source instanceof HTMLCanvasElement)) return;
    const sw = source.width;
    const sh = source.height;
    const w = Math.round(sw / DOWNSAMPLE);
    const h = Math.round(sh / DOWNSAMPLE);
    const ox = w * PADDING;
    const oy = h * PADDING;
    const texture = bout.textures.createCanvas(key, w * CELLS, h * CELLS);
    if (!texture) return;
    const ctx = texture.getContext();
    // Start with the actual venue floor at the outside of the apron.
    ctx.drawImage(source, 0, sh - 1, 1, 1, 0, 0, w * CELLS, h * CELLS);
    // Keep mirrored architecture above the highest post, never reflect a ring or a wrestler.
    const wall = Math.floor(sh * ringProjection([0, RING_MODEL.postHeight, -RING_MODEL.postZ])[1]) - 2;
    const wallH = Math.round((wall * h) / sh);
    for (let col = 0; col < CELLS; col++) {
      ctx.save();
      ctx.translate(col * w + (col % 2 ? w : 0), 0);
      if (col % 2) ctx.scale(-1, 1);
      // Top edge prolongs the wall struts, then mirrored real lamps and wall panelling.
      ctx.drawImage(source, 0, 0, sw, 1, 0, 0, w, oy);
      ctx.drawImage(source, 0, 0, sw, wall, 0, oy, w, wallH);
      ctx.restore();
    }
    // Only outer-edge wall trim, railing and floor extend below the wall; there
    // is no duplicate platform. The original full-resolution base covers the centre.
    ctx.drawImage(source, 0, wall, 1, sh - wall, 0, oy + wallH, ox, h - wallH);
    ctx.drawImage(source, sw - 1, wall, 1, sh - wall, ox + w, oy + wallH, ox, h - wallH);
    texture.refresh();
  }
  return bout.add.image(0, 0, key).setDepth(-1);
}
