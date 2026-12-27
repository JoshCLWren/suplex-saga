// The health bar over a man on the map.
import type { DojoScene } from '../DojoScene';
import type { RovingWrestlerEntity } from './types';

/** All this module may touch of the scene. */
export type HpBarDojo = Pick<DojoScene, 'people'>;

export function updateEntityHpBar(dojo: HpBarDojo, r: RovingWrestlerEntity): void {
  const show = !r.isJailed && !r.knockedOut && (r.hp < r.maxHp || Boolean(r.hostileTo));
  r.hpBarBg
    .setVisible(show)
    .setPosition(r.sprite.x, r.sprite.y - 90 * dojo.people)
    .setDepth(904);
  const pct = Math.max(0, Math.min(1, r.hp / Math.max(1, r.maxHp)));
  r.hpBarFill
    .setVisible(show)
    .setPosition(r.sprite.x - 20, r.sprite.y - 90 * dojo.people)
    .setDisplaySize(Math.max(1, Math.round(40 * pct)), 5)
    .setFillStyle(r.isAlly ? 0x2ed573 : pct < 0.35 ? 0xff4757 : 0xffd447)
    .setDepth(905);
}
