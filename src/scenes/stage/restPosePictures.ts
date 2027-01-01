import { exitFloor } from './nativeExitDepth';
import type Phaser from 'phaser';
import type { CombatUnit } from '../battle/types';
import { POSE } from '../../systems/paperDoll';
import { stagePixelsPerMetre } from '../three/modelScale';
import { PAIR_FLOOR, PAIR_H, PX_PER_METRE } from '../three/pairRenderer';
import type { Running } from './nativeRun';
import type { RingGeometry } from './types';

type Rest = {
  unit: CombatUnit;
  picture: Phaser.GameObjects.Sprite;
  key: string;
  offsetMetres: number;
  floorOffsetMetres: number;
  mirrored: boolean;
  suppressed: boolean;
  perch?: { padHeight: number; inward: 1 | -1 };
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
    const file = m.scene.file;
    if (file?.attackerEnds !== 'on_top_rope' || !this.rests.get(attacker)?.perch) this.clear(attacker);
    if (file?.defenderEnds !== 'on_top_rope' || !this.rests.get(target)?.perch) this.clear(target);
    if (!m.continuous || !file || !m.scene.captureActor || m.clip < m.scene.length) return;
    const centre = m.hips.cameraX ?? m.dive?.cameraX ?? 0;
    const offset = (role: 'a' | 'b') =>
      m.exitDepth && m.hips.depth
        ? (exitFloor(m.exitDepth, m.floor, m.metre, 0) - exitFloor(m.exitDepth, m.floor, m.metre, m.hips.depth[role])) /
          m.metre
        : 0;
    if (file.attackerEnds === 'down')
      this.save(
        attacker,
        m.scene.captureActor('attacker'),
        m.dir,
        centre - m.hips.a,
        undefined,
        undefined,
        offset('a')
      );
    if (file.defenderEnds === 'down')
      this.save(target, m.scene.captureActor('defender'), m.dir, centre - m.hips.b, undefined, undefined, offset('b'));
  }

  /** Retain the actual final planted feet of a solo transition, not the wide idle atlas frame. */
  capturePerch(
    unit: CombatUnit,
    canvas: HTMLCanvasElement,
    inward: 1 | -1,
    padHeight: number,
    ring: RingGeometry
  ): void {
    this.clear(unit);
    this.save(unit, canvas, inward, 0, { padHeight, inward }, ring);
  }

  private save(
    unit: CombatUnit,
    canvas: HTMLCanvasElement | undefined,
    direction: 1 | -1,
    offset: number,
    perch?: Rest['perch'],
    ring?: RingGeometry,
    floorOffsetMetres = 0
  ) {
    if (!canvas || !unit.sprite) return;
    const key = 'native_rest_' + unit.uid;
    this.scene.textures.addCanvas(key, canvas);
    const picture = this.scene.add.sprite(0, 0, key).setOrigin(0.5, 1 - (PAIR_FLOOR * PX_PER_METRE) / PAIR_H);
    this.rests.set(unit, {
      unit,
      picture,
      key,
      offsetMetres: direction * offset,
      floorOffsetMetres,
      mirrored: direction < 0,
      suppressed: false,
      perch,
    });
    this.sync(ring);
  }

  sync(ring?: RingGeometry): void {
    for (const [unit, rest] of this.rests) {
      const source = unit.sprite;
      if (!source || !source.active) {
        this.clear(unit);
        continue;
      }
      const frame = Number(source.frame.name);
      const atRest = rest.perch ? unit.stance === 'top' : frame === POSE.FLAT || frame === POSE.FACE_DOWN;
      if (source.visible && !atRest) {
        // Recovery and pin-specific support frames must never be covered by a stale endpoint.
        this.clear(unit);
        continue;
      }
      const visible = source.visible && atRest;
      if (visible && rest.perch && !ring) continue;
      if (visible) {
        const metre = stagePixelsPerMetre(unit.unitScale);
        const x =
          rest.perch && ring
            ? rest.perch.inward === 1
              ? ring.postLeft
              : ring.postRight
            : source.x + rest.offsetMetres * metre;
        const y =
          rest.perch && ring ? ring.postY + rest.perch.padHeight * metre : source.y + rest.floorOffsetMetres * metre;
        rest.picture
          .setPosition(x, y)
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
