// Weapons in men's hands, during a move and between moves.
import type Phaser from 'phaser';
import type { BodyPose } from '../../data/moves';
import { carryAngle, heldWeapon, WEAPON_CELL, WEAPON_GRIP, weaponLook, weaponScale } from '../../systems/weaponArt';
import { frameOfPose } from '../../systems/paperDoll';
import { isModelTexture, modelHand } from '../three/hands';
import type { CombatUnit } from '../BattleScene';
import { FEET_ORIGIN, NAME_OF } from './place';
import type { Playing } from './types';

export class HeldWeapons {
  private weapons = new Map<string, Phaser.GameObjects.Sprite>();

  constructor(private scene: Phaser.Scene) {}

  private weaponSprite(u: CombatUnit): Phaser.GameObjects.Sprite {
    let s = this.weapons.get(u.uid);
    if (!s) {
      s = this.scene.add.sprite(0, 0, 'weapons', 0).setOrigin(WEAPON_GRIP.x / WEAPON_CELL, WEAPON_GRIP.y / WEAPON_CELL);
      this.weapons.set(u.uid, s);
    }
    return s;
  }

  hold(
    u: CombatUnit,
    name: string,
    b: BodyPose,
    w: number,
    ox: number,
    floor: number,
    dir: number,
    unit: number,
    depth: number
  ): void {
    const solid = u.sprite && isModelTexture(u.sprite.texture.key);
    const at = heldWeapon(b, w, 1, u.appearance.build, solid ? modelHand(frameOfPose(b.p)) : undefined);
    const s = weaponScale(name, unit);
    this.weaponSprite(u)
      .setVisible(true)
      .setFrame(weaponLook(name).cell)
      .setPosition(ox + dir * at.x * unit, floor - at.y * unit)
      .setScale(at.flip !== dir < 0 ? -s : s, s)
      .setAngle(at.angle * dir)
      .setDepth(depth);
  }

  /** Between moves a man keeps hold of the weapon he last swung. */
  carry(units: CombatUnit[], now: Playing | null): void {
    for (const u of units) {
      const s = u.sprite;
      const busy = now?.attacker === u && now.walk >= now.walkMs;
      if (busy && now?.weapon) continue;
      const p = NAME_OF.get(Number(s?.frame.name)) ?? 'stand';
      // Only on his feet with his hands free: nobody applies a hold with a trash can under his arm
      const handsFree =
        !busy && (p === 'stand' || p === 'step1' || p === 'step2' || p.startsWith('walk_') || p.startsWith('run_'));
      if (!u.holding || !s?.visible || !handsFree || u.stance === 'down' || u.ko) {
        this.weapons.get(u.uid)?.setVisible(false);
        continue;
      }
      const dir = s.flipX ? -1 : 1;
      // Behind him, so his fist closes over the handle
      this.hold(
        u,
        u.holding,
        { p, x: 0, y: 0, r: 0, f: 1 },
        carryAngle(u.holding),
        s.x,
        // between moves the sprite hangs from the foot of its frame, a little below his feet
        s.y - (s.originY - FEET_ORIGIN) * s.displayHeight,
        dir,
        u.visibleHeight,
        s.depth - 0.5
      );
    }
  }
}
