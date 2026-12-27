// The ring on the map: a second copy of its front ropes and posts, drawn over whoever is in the ring.
import type Phaser from 'phaser';
import { solesY } from '../shadow';
import type { DojoScene } from '../DojoScene';

type RopesDojo = Pick<
  DojoScene,
  'add' | 'phaserScene' | 'roomLayer' | 'player' | 'playerShadow' | 'rovingWrestlers' | 'syncWeapons'
>;

export interface MapRing {
  x: number;
  y: number;
  scale: number;
}

// All in the ring painting's own pixels, which is a 512 square.
const HALF = 256;
const LEFT = { x: 14, y: 322 };
const FRONT = { x: 255, y: 436 };
const RIGHT = { x: 497, y: 322 };
/** How high each front rope hangs: at the side corners, and at the front one. */
const ROPES = [
  { side: 254, front: 358 },
  { side: 277, front: 381 },
  { side: 301, front: 405 },
];
const POSTS: ReadonlyArray<readonly [x: number, y: number, width: number, height: number]> = [
  [5, 240, 12, 133],
  [495, 240, 12, 133],
  [249, 345, 14, 152],
];
const TEXTURE = 'prop_ring_front';

/** The front edge of the mat, on the map, across from `x`. */
export function matEdgeY(ring: MapRing, x: number): number {
  const px = Math.min(RIGHT.x, Math.max(LEFT.x, (x - ring.x) / ring.scale + HALF));
  const [a, b] = px < FRONT.x ? [LEFT, FRONT] : [FRONT, RIGHT];
  const py = a.y + ((px - a.x) / (b.x - a.x)) * (b.y - a.y);
  return ring.y + (py - HALF) * ring.scale;
}

/** The depth of the front ropes: below the mat's front corner, so below any man standing on the mat. */
export function ropeDepth(ring: MapRing): number {
  return ring.y + (FRONT.y - HALF) * ring.scale + 40;
}

/** The depth for a man at `y` whose soles are at `soles`: under the ropes on the mat, over them in front of it. */
export function manDepth(ring: MapRing, x: number, y: number, soles: number): number {
  return soles > matEdgeY(ring, x) ? Math.max(y, ropeDepth(ring) + y / 10000) : y;
}

/** The front ropes, pads and posts alone, cut out of the ring painting. */
function frontTexture(scene: Phaser.Scene): string {
  if (scene.textures.exists(TEXTURE)) return TEXTURE;
  const art = scene.textures.get('prop_ring').getSourceImage() as HTMLImageElement;
  const canvas = document.createElement('canvas');
  canvas.width = art.width;
  canvas.height = art.height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cut = (draw: () => void) => {
      ctx.save();
      ctx.beginPath();
      draw();
      ctx.clip();
      ctx.drawImage(art, 0, 0);
      ctx.restore();
    };
    for (const [x, y, width, height] of POSTS) cut(() => ctx.rect(x, y, width, height));
    for (const { side, front } of ROPES) {
      for (const end of [43, 468]) {
        cut(() => {
          ctx.moveTo(end, side - 4);
          ctx.lineTo(FRONT.x, front - 4);
          ctx.lineTo(FRONT.x, front + 4);
          ctx.lineTo(end, side + 4);
          ctx.closePath();
        });
        cut(() => ctx.arc(end, side, 9, 0, Math.PI * 2));
      }
      cut(() => ctx.arc(FRONT.x, front, 9, 0, Math.PI * 2));
      cut(() => ctx.rect(14, side - 4, 24, 8));
      cut(() => ctx.rect(473, side - 4, 24, 8));
    }
  }
  scene.textures.addCanvas(TEXTURE, canvas);
  return TEXTURE;
}

/** Puts every man on the right side of the ropes. */
function sortRound(dojo: RopesDojo, ring: MapRing): void {
  const men = dojo.rovingWrestlers.map((r) => ({ sprite: r.sprite, shadow: r.shadow }));
  if (dojo.player) men.push({ sprite: dojo.player, shadow: dojo.playerShadow });
  for (const { sprite, shadow } of men) {
    if (!sprite.active) continue;
    const depth = manDepth(ring, sprite.x, sprite.y, solesY(sprite, sprite.y));
    sprite.setDepth(depth);
    // a shadow lies just under its man, and over the ropes when he stands in front of them
    shadow.setDepth(depth === sprite.y ? sprite.y - 1 : depth - 0.00001);
  }
}

/** A ring on the map, with ropes that hide the men standing in it. Goes when the room is cleared. */
export function addRing(dojo: RopesDojo, x: number, y: number, scale: number): void {
  const image = dojo.add.image(x, y, 'prop_ring').setScale(scale);
  dojo.roomLayer.add(image);
  const scene = dojo.phaserScene;
  const ring = { x, y, scale };
  const front = scene.add.image(x, y, frontTexture(scene)).setScale(scale).setDepth(ropeDepth(ring));
  const sort = () => sortRound(dojo, ring);
  // carried weapons and the manager copy a man's depth, so the men are sorted before those are placed
  scene.events.off('postupdate', dojo.syncWeapons, scene);
  scene.events.on('postupdate', sort);
  scene.events.on('postupdate', dojo.syncWeapons, scene);
  image.once('destroy', () => {
    front.destroy();
    scene.events.off('postupdate', sort);
  });
}
