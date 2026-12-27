// A manager's kick out on the floor, where the referee cannot see it.
import { sound } from '../../systems/audio';
import { MANAGER_PLAY } from '../../systems/managerPlay';
import { POSE } from '../../systems/paperDoll';
import { ACT, managerFrame, type Corner } from '../Ringside';
import type { CombatUnit } from './types';
import { showFloatingText, spawnImpactBurst, type EffectsBout } from './effects';
import { tween, wait, type TimingBout } from './timing';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type CheapShotBout = Pick<BattleScene, 'emitSnapshot' | 'logText' | 'ringside'> & EffectsBout & TimingBout;

const STEP_MS = 520;

/** He walks in, so he is never seen sliding. */
async function stepTo(bout: CheapShotBout, corner: Corner, x: number, y: number): Promise<void> {
  await tween(bout, {
    targets: corner.sprite,
    x,
    y,
    duration: STEP_MS,
    onUpdate: (t: Phaser.Tweens.Tween) => {
      corner.sprite.setFrame(managerFrame(corner.managerId, Math.floor(t.progress * 8) % 4));
    },
  });
}

export async function cheapShot(bout: CheapShotBout, corner: Corner, target: CombatUnit, boss: string): Promise<void> {
  const man = target.sprite;
  if (!man) return;
  const side = target.team === 'rival' ? 'player' : 'rival';
  const home = { x: corner.sprite.x, y: corner.sprite.y, depth: corner.sprite.depth };
  const tall = target.visibleHeight;
  // holds his busy time so he does not fidget part way there
  bout.ringside.act(side, 'jab', STEP_MS * 2 + 1200);
  corner.sprite.setDepth(man.depth + 1);
  await stepTo(bout, corner, man.x - corner.dir * tall * 0.35, target.shadow?.y ?? target.homeY);

  corner.sprite.setFrame(managerFrame(corner.managerId, ACT.jab));
  const stood = man.frame.name;
  if (target.stance === 'up') man.setFrame(POSE.HURT);
  sound.playSfx('sfx_hit');
  spawnImpactBurst(bout, man.x, man.y - tall * 0.3, 0xffd447, 8);
  showFloatingText(bout, man.x, man.y - tall * 1.05, 'CHEAP SHOT!', '#ff8a47');
  target.sta = Math.max(0, target.sta - MANAGER_PLAY.tripStamina);
  bout.logText = `${boss} kicks ${target.name} while the referee cannot see!`;
  bout.emitSnapshot();
  await wait(bout, 700);
  man.setFrame(stood);

  corner.sprite.setFlipX(corner.dir > 0);
  await stepTo(bout, corner, home.x, home.y);
  corner.sprite.setFlipX(corner.dir < 0).setDepth(home.depth);
  bout.ringside.act(side, 'rest', 0);
}
