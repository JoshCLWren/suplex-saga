import Phaser from 'phaser';
import { SHEET_SCALE } from '../systems/characterRenderer';
import { isModelTexture, modelHand } from './three/hands';
import { DOLL_STANDING_PX, POSE } from '../systems/paperDoll';
import type { BodyBuild } from '../types';
import { carryAngle, mapHand, WEAPON_CELL, WEAPON_GRIP, weaponLook, weaponScale } from '../systems/weaponArt';
import { handSpot } from '../systems/weaponHands';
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

  update(man: Phaser.GameObjects.Sprite, build: BodyBuild, name: string | null): void {
    const frame = Number(man.frame.name);
    // knocked flat, or in a pose with no free fist: nothing to hold it with
    const hand = mapHand(build, frame);
    if (!name || !hand || !man.visible) {
      this.image.setVisible(false);
      return;
    }
    const facing = man.flipX ? -1 : 1;
    const angle = frame === POSE.WIND_UP ? -125 : frame === POSE.SWING ? 5 : carryAngle(name);
    const unit = man.scaleY * DOLL_STANDING_PX * SHEET_SCALE;
    const scale = weaponScale(name, unit);
    const at = (isModelTexture(man.texture.key) && modelHand(frame)) || handSpot(build, hand);
    this.image
      .setVisible(true)
      .setFrame(weaponLook(name).cell)
      .setPosition(man.x + facing * at.across * unit, solesY(man, man.y) - at.up * unit)
      .setScale(facing * scale, scale)
      .setAngle(facing * angle)
      .setDepth(man.depth + 0.5);
  }

  destroy(): void {
    this.image.destroy();
  }
}
