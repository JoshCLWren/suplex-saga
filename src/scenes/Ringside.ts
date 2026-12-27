import Phaser from 'phaser';

type Side = 'player' | 'rival';

/** Painted managers, head and shoulders used by the menus. */
export const MANAGER_CELL = 384;
const COLUMNS: Record<string, number> = { eddie_vane: 0, coach_kowal: 1, viper_vance: 2, glamour_gus: 3 };
/** The moving sheet: twelve per man, four steps of a walk then eight things he does at ringside. */
const PER_MAN = 12;
export const ACT = { cheer: 4, clap: 5, point: 6, shout: 7, argue: 8, jab: 9, knux: 10, rest: 11 } as const;
export type Act = keyof typeof ACT;
/** What he gets up to unprompted: mostly standing with his arms folded. */
const FIDGETS: readonly Act[] = ['rest', 'rest', 'rest', 'clap', 'point', 'shout', 'cheer'];
/** In painted pixels: his feet and his height. */
export const FEET_Y = 361;
export const PAINTED_HEIGHT = 302;
export const HEIGHT_AGAINST_WRESTLER = 0.96;
/** Half the widest pose on the sheet (a man arguing, 130 painted pixels), as a share of a wrestler's height. */
export const CORNER_ROOM = (130 / PAINTED_HEIGHT) * HEIGHT_AGAINST_WRESTLER;

export const managerFrame = (managerId: string, step: number): number => (COLUMNS[managerId] ?? 0) * PER_MAN + step;

export interface Corner {
  sprite: Phaser.GameObjects.Sprite;
  visibleHeight: number;
  managerId: string;
  dir: 1 | -1;
  /** Holding a pose until then, so he does not fidget out of it. */
  busyUntil: number;
}

/** The managers on the apron, one per side. */
export class Ringside {
  private corners = new Map<Side, Corner>();

  constructor(private scene: Phaser.Scene) {}

  add(side: Side, managerId: string | null | undefined, depth: number): void {
    if (!managerId || COLUMNS[managerId] === undefined) return;
    const dir = side === 'player' ? 1 : -1;
    // both sides can hire the same man: the rival's then wears other colours
    const sheet = side === 'rival' && this.corners.get('player')?.managerId === managerId ? 'manager_moves_alt' : 'manager_moves';
    const sprite = this.scene.add
      .sprite(0, 0, sheet, managerFrame(managerId, ACT.rest))
      .setOrigin(0.5, FEET_Y / MANAGER_CELL)
      .setFlipX(dir < 0)
      .setDepth(depth);
    const corner: Corner = { sprite, visibleHeight: 100, managerId, dir, busyUntil: 0 };
    this.corners.set(side, corner);
    const fidget = this.scene.time.addEvent({
      delay: 850 + this.corners.size * 130,
      loop: true,
      callback: () => {
        if (!sprite.active) return fidget.remove();
        if (this.scene.time.now >= corner.busyUntil) sprite.setFrame(managerFrame(managerId, ACT[Phaser.Math.RND.pick([...FIDGETS])]));
      },
    });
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

  act(side: Side, act: Act, ms: number): void {
    const c = this.corners.get(side);
    if (!c) return;
    c.busyUntil = this.scene.time.now + ms;
    c.sprite.setFrame(managerFrame(c.managerId, ACT[act]));
  }

  /** Fists in the air when his man does something good; the other one has something to say about it. */
  shout(side: Side): void {
    this.act(side, 'cheer', 900);
    this.act(side === 'player' ? 'rival' : 'player', 'point', 900);
  }
}
