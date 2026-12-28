import type Phaser from 'phaser';

/** Painted sheets nobody is showing that are kept anyway, so walking back into a room does not repaint them. */
export const SPARE_SHEETS = 8;

const sheets = new Set<string>(); // least recently asked for first

export function noteSheet(key: string): void {
  sheets.delete(key);
  sheets.add(key);
}

/** The sheets to free: those off screen, except the few asked for most recently. */
export function staleSheets(known: Iterable<string>, inUse: ReadonlySet<string>, spare = SPARE_SHEETS): string[] {
  const idle = [...known].filter((key) => !inUse.has(key));
  return idle.slice(0, Math.max(0, idle.length - spare));
}

function collectTextures(objects: Phaser.GameObjects.GameObject[], into: Set<string>): void {
  for (const object of objects) {
    const { texture, list } = object as { texture?: { key: string }; list?: Phaser.GameObjects.GameObject[] };
    if (texture) into.add(texture.key);
    if (Array.isArray(list)) collectTextures(list, into); // containers and layers
  }
}

/** A sheet is about 18 MB, so without this every new face stays in memory until the page closes. */
export function freeStaleSheets(game: Phaser.Game): void {
  const inUse = new Set<string>();
  for (const scene of game.scene.scenes) collectTextures(scene.children?.list ?? [], inUse);
  for (const key of staleSheets(sheets, inUse)) {
    sheets.delete(key);
    if (game.textures.exists(key)) game.textures.remove(key);
  }
}
