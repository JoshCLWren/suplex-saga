// Voluntary submission and technical stoppage are distinct visual outcomes.
import { REF } from '../../data/refereeAsset';
import { POSE } from '../../systems/paperDoll';
import { sound } from '../../systems/audio';
import { bodyX } from './unitRules';
import { showFloatingText, spawnImpactBurst } from './effects';
import { wait } from './timing';
import type { BattleScene } from '../BattleScene';
import type { FinishBout } from './finish';

const TAPS = 3;

export async function playSubmissionFinish(
  bout: FinishBout,
  fall: NonNullable<BattleScene['lastFall']>
): Promise<void> {
  if (fall.kind === 'passout' || (fall.kind === 'tap' && fall.loser.outCold)) {
    // Technical submission: the referee stops it, not a conscious hand slap.
    const x = bodyX(fall.loser);
    const floor = fall.loser.sprite?.y ?? fall.loser.homeY;
    bout.stage.focus({ x, y: floor - fall.loser.visibleHeight * 0.4, spread: fall.loser.visibleHeight });
    bout.stage.refereeShows(REF.WAVE);
    showFloatingText(bout, x, floor - fall.loser.visibleHeight * 0.45, 'REFEREE STOPPAGE!', '#ffd447');
    await wait(bout, 750);
  } else if (fall.kind === 'tap') {
    const x = bodyX(fall.loser);
    bout.stage.focus({ x, y: fall.loser.homeY - fall.loser.visibleHeight * 0.4, spread: fall.loser.visibleHeight });
    bout.stage.refereeShows(REF.WAVE);
    // the man on top has let go: he drops out of the hold, onto his face
    fall.loser.sprite?.setAngle(0).setFrame(POSE.FACE_DOWN).setPosition(x, fall.loser.homeY);
    const tapper = fall.loser.sprite;
    for (let i = 0; i < TAPS; i++) {
      // hand up, on its way down, then flat on the mat: the noise comes with the slap
      for (const step of [0, 1]) {
        tapper?.setFrame(POSE.TAP + step);
        await wait(bout, 90);
      }
      tapper?.setFrame(POSE.TAP + 2);
      sound.playSfx('sfx_hit', { volume: 0.9 });
      bout.cameras.main.shake(90, 0.006);
      showFloatingText(
        bout,
        x + (i - 1) * fall.loser.visibleHeight * 0.3,
        fall.loser.homeY - fall.loser.visibleHeight * 0.45,
        'TAP!',
        '#ffd447'
      );
      if (tapper) spawnImpactBurst(bout, x + fall.loser.visibleHeight * 0.4, fall.loser.homeY - 6, 0xffffff, 6);
      await wait(bout, 130);
      tapper?.setFrame(POSE.TAP + 3);
      await wait(bout, 90);
    }
  }
}
