import Phaser from 'phaser';
import { FEET_Y, managerFrame, ACT, HEIGHT_AGAINST_WRESTLER, MANAGER_CELL, PAINTED_HEIGHT } from './Ringside';
import { gameState } from '../systems/gameState';
import { managerLine } from '../systems/townTalk';
import { tapToTalk } from './dojo/tapToTalk';

/** In a map sprite's cell: where his soles are, and how much of its height a standing man fills. */
const SOLES = 720 / 768;
const MAN_IN_CELL = 0.77;
/** How far behind he walks, in his man's heights, and how far one painted step carries him. */
const BEHIND = 0.55;
const STRIDE = 0.12;
const WALK_FRAMES = 4;

/** Your manager keeps at your shoulder wherever you go. */
export class MapManager {
  private sprite: Phaser.GameObjects.Sprite | null = null;
  private walked = 0;
  private side = -1;
  private id = '';
  private lastX = 0;

  constructor(private scene: Phaser.Scene) {}

  update(man: Phaser.GameObjects.Sprite, managerId: string | null, deltaMs: number): void {
    if (!managerId) {
      this.sprite?.destroy();
      this.sprite = null;
      return;
    }
    this.id = managerId;
    const tall = man.displayHeight * MAN_IN_CELL;
    const feet = man.y + (SOLES - man.originY) * man.displayHeight;
    // behind him is the side he is walking away from
    if (Math.abs(man.x - this.lastX) > 0.5) this.side = man.x > this.lastX ? -1 : 1;
    this.lastX = man.x;
    const wantX = man.x + this.side * tall * BEHIND;
    const wantY = feet - tall * 0.04;
    if (!this.sprite?.active) {
      this.sprite = this.scene.add.sprite(wantX, wantY, 'manager_moves').setOrigin(0.5, FEET_Y / MANAGER_CELL);
      tapToTalk(this.scene, this.sprite, () => managerLine(gameState.data, this.id));
    }
    const s = this.sprite;
    s.setScale((tall * HEIGHT_AGAINST_WRESTLER) / PAINTED_HEIGHT);
    const dx = wantX - s.x;
    const dy = wantY - s.y;
    const far = Math.hypot(dx, dy);
    // through a door he is simply there
    const step = far > tall * 4 ? far : Math.min(far, Math.max(far * 4, tall) * (deltaMs / 1000));
    if (far > 1) s.setPosition(s.x + (dx / far) * step, s.y + (dy / far) * step);
    s.setDepth(man.depth - 0.1);
    if (far > tall * 0.08) {
      this.walked += step;
      s.setFrame(managerFrame(managerId, Math.floor(this.walked / (tall * STRIDE)) % WALK_FRAMES));
      if (Math.abs(dx) > 1) s.setFlipX(dx < 0);
    } else {
      s.setFrame(managerFrame(managerId, ACT.rest)).setFlipX(man.x < s.x);
    }
  }
}
