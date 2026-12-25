import Phaser from 'phaser';
import type { CornerItem } from '../systems/cornerHelp';

type Side = 'player' | 'rival';

/** Painted managers: one column each, one row per pose. */
export const MANAGER_CELL = 384;
const COLUMNS: Record<string, number> = { eddie_vane: 0, coach_kowal: 1, viper_vance: 2, glamour_gus: 3 };
const PER_ROW = 4;
const STAND = 0;
const OFFER = 1;
const SHOUT = 2;
/** In painted pixels: his feet, his height, and his open hand when he offers something. */
const FEET_Y = 361;
const PAINTED_HEIGHT = 302;
const HAND = { x: 303, y: 172 } as const;

export const ITEM_CELL = 192;
const ITEM_PAINTED = 176;
/** Which painting, and its size against a man's height. Bigger than life so it reads on a phone. */
const ITEM_LOOK: Record<CornerItem, { cell: number; size: number }> = {
  protein_shake: { cell: 0, size: 0.26 },
  electrolyte: { cell: 1, size: 0.22 },
  smelling_salts: { cell: 2, size: 0.2 },
  neck_brace: { cell: 3, size: 0.2 },
};
const SHOUT_MS = 800;
const HEIGHT_AGAINST_WRESTLER = 0.96;

export interface Corner {
  sprite: Phaser.GameObjects.Sprite;
  visibleHeight: number;
  column: number;
  dir: 1 | -1;
}

/** The managers on the apron, one per side, and the things they hand over. */
export class Ringside {
  private corners = new Map<Side, Corner>();

  constructor(private scene: Phaser.Scene) {}

  add(side: Side, managerId: string | null | undefined, depth: number): void {
    const column = managerId ? COLUMNS[managerId] : undefined;
    if (column === undefined) return;
    const dir = side === 'player' ? 1 : -1;
    const sprite = this.scene.add
      // both sides can hire the same man: the rival's then wears other colours
      .sprite(0, 0, side === 'rival' && this.corners.get('player')?.column === column ? 'managers_alt' : 'managers', column)
      .setOrigin(0.5, FEET_Y / MANAGER_CELL)
      .setFlipX(dir < 0)
      .setDepth(depth);
    this.corners.set(side, { sprite, visibleHeight: 100, column, dir });
  }

  at(side: Side): Corner | undefined {
    return this.corners.get(side);
  }

  place(side: Side, x: number, y: number, manHeight: number): void {
    const c = this.corners.get(side);
    if (!c) return;
    c.visibleHeight = manHeight * HEIGHT_AGAINST_WRESTLER;
    c.sprite.setPosition(x, y).setScale(c.visibleHeight / PAINTED_HEIGHT);
  }

  private pose(c: Corner, row: number): void {
    c.sprite.setFrame(row * PER_ROW + c.column);
  }

  /** Fist in the air when his man does something good. */
  shout(side: Side): void {
    const c = this.corners.get(side);
    if (!c) return;
    this.pose(c, SHOUT);
    this.scene.time.delayedCall(SHOUT_MS, () => {
      if (c.sprite.active && Number(c.sprite.frame.name) === SHOUT * PER_ROW + c.column) this.pose(c, STAND);
    });
  }

  /** Holds the item out. The caller moves it from there and calls `done`. */
  offer(side: Side, item: CornerItem, depth: number): { prop: Phaser.GameObjects.Sprite; done: () => void } | null {
    const c = this.corners.get(side);
    if (!c) return null;
    this.pose(c, OFFER);
    const k = c.sprite.scaleX;
    const look = ITEM_LOOK[item];
    const size = look.size * c.visibleHeight;
    const prop = this.scene.add
      .sprite(
        c.sprite.x + c.dir * (HAND.x - MANAGER_CELL / 2) * k,
        c.sprite.y - (FEET_Y - HAND.y) * k - size * 0.4,
        'items',
        look.cell
      )
      .setScale(size / ITEM_PAINTED)
      .setDepth(depth);
    return { prop, done: () => this.pose(c, STAND) };
  }
}
