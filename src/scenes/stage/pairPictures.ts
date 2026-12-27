// The painted picture that stands in for both men during some holds.
import type Phaser from 'phaser';
import {
  composePair,
  PAIR_FRAME,
  PAIR_FRAMES,
  pairMirrored,
  pairPicture,
  pairScale,
  type PairSheet,
} from '../../systems/pairArt';
import { LINEAR_FILTER, SHEET_SCALE } from '../../systems/characterRenderer';
import type { CombatUnit } from '../BattleScene';
import type { Playing } from './types';

export class PairPictures {
  pair: PairSheet | null = null;
  sprite?: Phaser.GameObjects.Sprite;
  private painted?: { look: string; sheet: PairSheet };

  constructor(private scene: Phaser.Scene) {}

  paint(move: string, a: CombatUnit, d: CombatUnit): PairSheet {
    // painting takes long enough to be felt, so the same two men are painted once
    const look = JSON.stringify([move, a.appearance, d.appearance]);
    if (this.painted?.look === look && this.scene.textures.exists('pair_move')) {
      this.sprite!.setTexture('pair_move', 0);
      return this.painted.sheet;
    }
    const sheet = composePair(move, a.appearance, d.appearance, SHEET_SCALE);
    const textures = this.scene.textures;
    this.sprite?.setVisible(false);
    if (textures.exists('pair_move')) textures.remove('pair_move');
    const texture = textures.addCanvas('pair_move', sheet.canvas)!;
    const size = PAIR_FRAME * SHEET_SCALE;
    for (let k = 0; k < PAIR_FRAMES; k++) texture.add(k, 0, (k % 4) * size, Math.floor(k / 4) * size, size, size);
    this.sprite?.setTexture('pair_move', 0);
    this.sprite ??= this.scene.add.sprite(0, 0, 'pair_move', 0).setVisible(false);
    texture.setFilter(LINEAR_FILTER);
    this.painted = { look, sheet };
    return sheet;
  }

  /** While a painted picture is up it stands in for both men. */
  show(m: Playing, x: number, floor: number, depth: number): void {
    // a blocked or dodged move gets no further than the grab
    const k = this.pair ? Math.min(pairPicture(m.move.id, m.ms), m.outcome === 'land' ? 7 : 1) : -1;
    const shown = k >= 0 && m.ms < m.end;
    this.sprite?.setVisible(shown);
    m.attacker.sprite!.setVisible(!shown);
    m.target.sprite!.setVisible(!shown);
    if (!shown) return;
    this.place(m.move.id, k, m.dir, m.unit, x, floor, depth);
  }

  place(move: string, k: number, dir: 1 | -1, size: number, x: number, floor: number, depth: number): void {
    const flip = dir < 0 !== pairMirrored(move, k);
    const at = this.pair!.anchors[k];
    const unit = (size / this.pair!.standing) * pairScale(move, k);
    this.sprite!.setFrame(k)
      .setOrigin((flip ? PAIR_FRAME - at.x : at.x) / PAIR_FRAME, at.y / PAIR_FRAME)
      .setFlipX(flip)
      .setScale(unit / SHEET_SCALE)
      .setPosition(x, floor)
      .setDepth(depth);
  }
}
