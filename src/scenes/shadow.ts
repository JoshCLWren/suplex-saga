import Phaser from 'phaser';

const KEY = 'soft_shadow';
export const SHADOW_W = 96;
export const SHADOW_H = 28;

/** A soft patch of shade for a man to stand on: darkest under him, fading to nothing. */
export function addShadow(scene: Phaser.Scene, x = 0, y = 0): Phaser.GameObjects.Image {
  if (!scene.textures.exists(KEY)) {
    const canvas = scene.textures.createCanvas(KEY, SHADOW_W, SHADOW_H)!;
    const ctx = canvas.getContext();
    const r = SHADOW_W / 2;
    ctx.translate(r, SHADOW_H / 2);
    ctx.scale(1, SHADOW_H / SHADOW_W);
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    shade.addColorStop(0, 'rgba(0,0,0,0.5)');
    shade.addColorStop(0.55, 'rgba(0,0,0,0.28)');
    shade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(-r, -r, SHADOW_W, SHADOW_W);
    canvas.refresh();
  }
  return scene.add.image(x, y, KEY);
}
