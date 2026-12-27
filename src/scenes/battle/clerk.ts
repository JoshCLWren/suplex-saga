// The supermarket's clerk: his mop and bucket stand by the back shelves and he cleans up after the men (#221).
import type Phaser from 'phaser';
import { say, type EffectsBout } from './effects';
import { tween, wait } from './timing';
import type { BattleScene } from '../BattleScene';

/** One 384px cell each. */
export const CLERK = { LEAN: 0, MOP_LEFT: 1, MOP_RIGHT: 2, WRING: 3, SIGH: 5, BUCKET: 6 } as const;
export const GRUMBLES = ["It's a living.", 'Aisle five. Again.', "I don't get paid enough for this."];

/** His feet in the cell, his height standing up, and how far the painted wringing puts the bucket beside him. */
const FEET = 360 / 384;
const STANDING_PX = 322;
const BUCKET_BESIDE = 43;
/** How far the bucket waits from where he leans. */
const BUCKET_AWAY = 150;

/** All this module may touch of the scene. */
export type ClerkBout = Pick<BattleScene, 'add' | 'floorProps' | 'ringBox'>;
/** What mopping up needs: the mess, and enough to walk him to it and let him speak. */
export type MopBout = Pick<BattleScene, 'floorProps' | 'match' | 'splats'> & EffectsBout;

interface Clerk {
  man: Phaser.GameObjects.Sprite;
  bucket: Phaser.GameObjects.Sprite;
  /** The height of a wrestler on screen, which sizes him. */
  unit: number;
  /** Where he leans, and where his bucket waits. */
  x: number;
  y: number;
  bucketX: number;
  cleaned: number;
  busy: boolean;
}

const clerks = new WeakMap<object, Clerk>();

/** Spills what has already come off the shelves and stands the clerk by it. */
export function openAisle(bout: ClerkBout): void {
  for (const [cell, rx, ry] of [
    [0, 0.1, 0.16],
    [3, 0.66, 0.06],
    [7, 0.93, 0.3],
    [5, 0.4, 0.12],
  ]) {
    bout.floorProps.push({ name: `food_${cell}`, rx, ry, sprite: bout.add.sprite(0, 0, 'food', cell).setDepth(6) });
  }
  // he faces in from the right, so the painted poses are mirrored
  const man = bout.add.sprite(0, 0, 'clerk_mop', CLERK.LEAN).setOrigin(0.5, FEET).setDepth(7).setFlipX(true);
  const bucket = bout.add.sprite(0, 0, 'clerk_mop', CLERK.BUCKET).setOrigin(0.5, FEET).setDepth(7).setFlipX(true);
  clerks.set(bout, { man, bucket, unit: 0, x: 0, y: 0, bucketX: 0, cleaned: 0, busy: false });
}

const scaleFor = (unit: number) => (unit * 0.95) / STANDING_PX;

export function placeClerk(bout: ClerkBout, unit: number): void {
  const c = clerks.get(bout);
  if (!c?.man.active) return;
  const box = bout.ringBox;
  const scale = scaleFor(unit);
  c.unit = unit;
  c.x = box.left + (box.right - box.left) * 0.93;
  c.y = box.top + (box.bottom - box.top) * 0.04;
  c.bucketX = c.x - BUCKET_AWAY * scale;
  c.man.setScale(scale).setPosition(c.x, c.y);
  c.bucket.setScale(scale).setPosition(c.bucketX, c.y);
}

/** Takes one mess off the floor at once, so nobody slips on it: thrown food first, then what was spilled. */
export function takeMess(bout: Pick<MopBout, 'floorProps' | 'splats'>): Phaser.GameObjects.Sprite | undefined {
  const thrown = bout.splats.shift();
  if (thrown) return thrown;
  const i = bout.floorProps.findIndex((p) => p.name.startsWith('food_'));
  if (i < 0) return undefined;
  const [spilled] = bout.floorProps.splice(i, 1);
  spilled.sprite.disableInteractive();
  return spilled.sprite;
}

/** Between rounds he mops up one piece of food and says what he thinks of it. Nobody waits for him. */
export async function mopUp(bout: MopBout): Promise<void> {
  const c = clerks.get(bout);
  if (bout.match.areaMatchType !== 'supermarket_brawl' || !c?.man.active || c.busy) return;
  const mess = takeMess(bout);
  if (!mess) return;
  const words = GRUMBLES[c.cleaned++ % GRUMBLES.length];
  const { man, bucket } = c;
  c.busy = true;

  man.setFrame(CLERK.SIGH);
  await tween(bout, { targets: man, x: mess.x, y: mess.y, duration: 700 });
  void say(bout, { sprite: man, visibleHeight: c.unit * 0.95 }, words, 1600);
  for (const frame of [CLERK.MOP_LEFT, CLERK.MOP_RIGHT, CLERK.MOP_LEFT, CLERK.MOP_RIGHT]) {
    man.setFrame(frame);
    await wait(bout, 220);
  }
  mess.destroy();

  // back to his bucket to wring it out; that picture has its own bucket in it
  man.setFrame(CLERK.SIGH);
  await tween(bout, { targets: man, x: c.bucketX + BUCKET_BESIDE * scaleFor(c.unit), y: c.y, duration: 700 });
  bucket.setVisible(false);
  man.setFrame(CLERK.WRING);
  await wait(bout, 600);
  bucket.setVisible(true);
  man.setFrame(CLERK.SIGH);
  await tween(bout, { targets: man, x: c.x, y: c.y, duration: 300 });
  man.setFrame(CLERK.LEAN);
  c.busy = false;
}
