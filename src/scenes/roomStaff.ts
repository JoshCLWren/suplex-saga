import Phaser from 'phaser';
import { STAFF } from '../data/roster';
import type { OverworldRoomId, WrestlerTemplate } from '../types';
import { ensureWrestlerTexture, ROOM_PEOPLE, ROOM_SPRITE_UNIT } from '../systems/characterRenderer';
import { addShadow, solesY } from './shadow';
import { POSE } from '../systems/paperDoll';
import { gameState } from '../systems/gameState';
import { staffLine } from '../systems/townTalk';
import { tapToTalk } from './dojo/tapToTalk';

/** Who is on duty where, in map units, and which part of the painting stands in front of him. */
interface Post {
  man: WrestlerTemplate;
  x: number;
  y: number;
  faceLeft?: boolean;
  /** On his feet and at ease, rather than leaning in as if seated. */
  stands?: boolean;
  /** Outline of the furniture he is behind, in the painting's own pixels, and where its foot is on the map. */
  furniture?: {
    outline: ReadonlyArray<readonly [number, number]>;
    baseY: number;
    /** A brass cage he stands behind: only its bright pixels in this box go in front, not the wall seen through it. */
    bars?: readonly [x: number, y: number, width: number, height: number];
    /** He stands beside it rather than behind it, so his shadow shows. */
    openFeet?: boolean;
  };
}

const POSTS: Partial<Record<OverworldRoomId, Post[]>> = {
  jail: [
    {
      man: STAFF.officer,
      x: 44,
      y: 505,
      stands: true,
      // the desk, so that men walking behind it are hidden by it
      furniture: {
        baseY: 567,
        outline: [
          [202, 635], [217, 620], [243, 573], [258, 573], [288, 607], [290, 635], [312, 635], [310, 750],
          [270, 775], [268, 840], [252, 908], [238, 908], [238, 893], [148, 893], [145, 908], [134, 908],
          [132, 810], [125, 802],
        ],
        openFeet: true,
      },
    },
    { man: STAFF.captain, x: 880, y: 500, faceLeft: true, stands: true },
  ],
  bank: [
    {
      man: STAFF.banker,
      x: 198,
      y: 262,
      stands: true,
      furniture: {
        baseY: 288,
        outline: [[143, 350], [175, 352], [440, 352], [491, 318], [491, 375], [480, 430], [408, 460], [222, 460], [148, 420]],
        bars: [152, 178, 328, 176],
      },
    },
  ],
  grocery: [
    {
      man: STAFF.grocer,
      x: 66,
      y: 515,
      stands: true,
      furniture: {
        baseY: 569,
        outline: [[0, 758], [150, 758], [168, 685], [170, 635], [282, 618], [283, 655], [278, 680], [263, 855], [200, 910], [0, 910]],
      },
    },
  ],
};

/** Copies just the brass of a cage, leaving the gaps between its bars open. */
function addBars(ctx: CanvasRenderingContext2D, art: HTMLImageElement, [x, y, width, height]: readonly [number, number, number, number]): void {
  const copy = document.createElement('canvas');
  copy.width = width;
  copy.height = height;
  const from = copy.getContext('2d');
  if (!from) return;
  from.drawImage(art, x, y, width, height, 0, 0, width, height);
  const pixels = from.getImageData(0, 0, width, height);
  const d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] < 115 || d[i + 1] < 80) d[i + 3] = 0;
  }
  from.putImageData(pixels, 0, 0);
  ctx.drawImage(copy, x, y);
}

/** A copy of part of the room painting, to draw in front of whoever stands behind it. */
function cutOut(scene: Phaser.Scene, room: OverworldRoomId, { outline, bars }: NonNullable<Post['furniture']>): string {
  const key = `front_${room}_${outline[0][0]}_${outline[0][1]}`;
  if (scene.textures.exists(key)) return key;
  const art = scene.textures.get(`room_${room}`).getSourceImage() as HTMLImageElement;
  const canvas = document.createElement('canvas');
  canvas.width = art.width;
  canvas.height = art.height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.save();
    ctx.beginPath();
    outline.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(art, 0, 0);
    ctx.restore();
    if (bars) addBars(ctx, art, bars);
  }
  scene.textures.addCanvas(key, canvas);
  return key;
}

/** Puts the room's staff at their posts. The caller destroys what comes back when it leaves the room. */
export function addRoomStaff(
  scene: Phaser.Scene,
  room: OverworldRoomId,
  mapWidth: number,
  mapHeight: number
): Phaser.GameObjects.GameObject[] {
  return (POSTS[room] ?? []).flatMap((post) => {
    const { man } = post;
    ensureWrestlerTexture(scene, man.spriteKey, man.appearance, undefined, true, false);
    const scale = Phaser.Math.Clamp(0.82 * man.heightScale, 0.7, 1.02) * ROOM_SPRITE_UNIT;
    const sprite = scene.add
      .sprite(post.x, post.y, man.spriteKey, post.stands ? POSE.STAND : POSE.IDLE)
      .setOrigin(0.5, 1)
      .setScale(scale)
      .setFlipX(Boolean(post.faceLeft))
      .setDepth(post.y);
    tapToTalk(scene, sprite, () => staffLine(gameState.data, man.id));
    const name = scene.add
      .text(post.x + (post.faceLeft ? 0 : 30), post.y - 138 * ROOM_PEOPLE, man.name.toUpperCase(), {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#1e3a8ae8',
        padding: { x: 7, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(905);
    const made: Phaser.GameObjects.GameObject[] = [sprite, name];
    if (!post.furniture || post.furniture.openFeet) made.push(addShadow(scene, post.x, solesY(sprite, post.y)).setDisplaySize(56 * ROOM_PEOPLE, 17 * ROOM_PEOPLE).setDepth(post.y - 1));
    if (post.furniture) {
      made.push(
        scene.add
          .image(0, 0, cutOut(scene, room, post.furniture))
          .setOrigin(0)
          .setDisplaySize(mapWidth, mapHeight)
          .setDepth(post.furniture.baseY)
      );
    }
    return made;
  });
}
