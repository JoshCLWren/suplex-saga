import Phaser from 'phaser';
import { POSE_NAMES, type BodyPose } from '../data/moves/format';
import { SHEET_SCALE } from '../systems/characterRenderer';
import { DOLL_STANDING_PX, POSE } from '../systems/paperDoll';
import { carryAngle, heldWeapon, WEAPON_CELL, WEAPON_GRIP, weaponLook, weaponScale } from '../systems/weaponArt';
import { solesY } from './shadow';

/** How long a weapon swing takes on the map; the first part of it is the wind-up. */
export const SWING_SECONDS = 0.34;
const WIND_UP_SHARE = 0.45;

/** The pose for this moment of a swing, `left` seconds from its end. */
export function swingFrame(left: number): number {
  return left > SWING_SECONDS * (1 - WIND_UP_SHARE) ? POSE.WIND_UP : POSE.SWING;
}

/** A weapon in a man's fist while he walks around: it follows his hand in whatever pose he is in. */
export class MapWeapon {
  private readonly image: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    this.image = scene.add
      .image(0, 0, 'weapons', 0)
      .setOrigin(WEAPON_GRIP.x / WEAPON_CELL, WEAPON_GRIP.y / WEAPON_CELL)
      .setVisible(false);
  }

  update(man: Phaser.GameObjects.Sprite, name: string | null): void {
    const frame = Number(man.frame.name);
    const down = frame === POSE.FLAT;
    if (!name || down || !man.visible) {
      this.image.setVisible(false);
      return;
    }
    const pose = frame === POSE.WIND_UP ? 'windup' : frame === POSE.SWING ? 'swing' : frame < 24 ? POSE_NAMES[frame] : 'stand';
    const facing = man.flipX ? -1 : 1;
    const body: BodyPose = { p: pose, x: 0, y: 0, r: 0, f: facing };
    const angle = frame === POSE.WIND_UP ? -125 : frame === POSE.SWING ? 5 : carryAngle(name);
    const at = heldWeapon(body, angle, 1);
    const unit = man.scaleY * DOLL_STANDING_PX * SHEET_SCALE;
    const scale = weaponScale(name, unit);
    this.image
      .setVisible(true)
      .setFrame(weaponLook(name).cell)
      .setPosition(man.x + at.x * unit, solesY(man, man.y) - at.y * unit)
      .setScale(at.flip ? -scale : scale, scale)
      .setAngle(at.angle)
      .setDepth(man.depth + 0.5);
  }

  destroy(): void {
    this.image.destroy();
  }
}
