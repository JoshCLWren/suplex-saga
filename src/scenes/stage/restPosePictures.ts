import type Phaser from 'phaser';
import type { CombatUnit } from '../battle/types';
import { POSE } from '../../systems/paperDoll';
import { stagePixelsPerMetre } from '../three/modelScale';
import { PAIR_FLOOR, PAIR_H, PX_PER_METRE } from '../three/pairRenderer';
import type { Running } from './nativeRun';

type Rest = {
  unit: CombatUnit;
  picture: Phaser.GameObjects.Sprite;
  key: string;
  offsetMetres: number;
  mirrored: boolean;
  suppressed: boolean;
};

/** The native endpoint is already computed, lit and projected. Keep only its individual pixels,
 * not a second live scene/model lease. The authoritative sprite still owns position, scale and frame. */
export class RestPosePictures {
  private rests = new Map<CombatUnit, Rest>();
  constructor(private scene: Phaser.Scene) {}

  private clear(unit: CombatUnit) {
    const rest = this.rests.get(unit);
    if (!rest) return;
    if (rest.suppressed) unit.sprite?.setAlpha(1);
    rest.picture.destroy();
    this.scene.textures.remove(rest.key);
    this.rests.delete(unit);
  }

  capture(m: Running): void {
    const { attacker, target } = m.o;
    this.clear(attacker);
    this.clear(target);
    const file = m.scene.file;
    if (!m.continuous || !file || !m.scene.captureActor || m.clip < m.scene.length) return;
    const centre = m.hips.cameraX ?? m.dive?.cameraX ?? 0;
    if (file.attackerEnds === 'down') this.save(attacker, m.scene.captureActor('attacker'), m.dir, centre - m.hips.a);
    if (file.defenderEnds === 'down') this.save(target, m.scene.captureActor('defender'), m.dir, centre - m.hips.b);
  }

  private save(unit: CombatUnit, canvas: HTMLCanvasElement | undefined, direction: 1 | -1, offset: number) {
    if (!canvas || !unit.sprite) return;
    const key = 'native_rest_' + unit.uid;
    this.scene.textures.addCanvas(key, canvas);
    const picture = this.scene.add.sprite(0, 0, key).setOrigin(0.5, 1 - (PAIR_FLOOR * PX_PER_METRE) / PAIR_H);
    this.rests.set(unit, {
      unit,
      picture,
      key,
      offsetMetres: direction * offset,
      mirrored: direction < 0,
      suppressed: false,
    });
    this.sync();
  }

  sync(): void {
    for (const [unit, rest] of this.rests) {
      const source = unit.sprite;
      if (!source || !source.active) {
        this.clear(unit);
        continue;
      }
      const frame = Number(source.frame.name);
      const lying = frame === POSE.FLAT || frame === POSE.FACE_DOWN;
      if (source.visible && !lying) {
        // Recovery and pin-specific support frames must never be covered by a stale endpoint.
        this.clear(unit);
        continue;
      }
      const visible = source.visible && lying;
      if (visible) {
        const metre = stagePixelsPerMetre(unit.unitScale);
        rest.picture
          .setPosition(source.x + rest.offsetMetres * metre, source.y)
          .setScale(metre / PX_PER_METRE)
          .setFlipX(rest.mirrored)
          .setDepth(source.depth);
        source.setAlpha(0);
      } else if (rest.suppressed) source.setAlpha(1);
      rest.suppressed = visible;
      rest.picture.setVisible(visible);
    }
  }

  dispose(): void {
    for (const unit of this.rests.keys()) this.clear(unit);
  }
}
