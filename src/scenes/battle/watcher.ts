// Whoever is in charge of an outside brawl stands by to watch.
import { STAFF } from '../../data/roster';
import { ensureWrestlerTexture, whenWrestlerTextureReady } from '../../systems/characterRenderer';
import { POSE } from '../../systems/paperDoll';
import type { BattleScene } from '../BattleScene';

export type WatcherBout = Pick<BattleScene, 'add' | 'match' | 'phaserScene' | 'watcher'>;

export function addWatcher(bout: WatcherBout): void {
  bout.watcher = undefined;
  const area = bout.match.areaMatchType;
  const inCharge =
    area === 'cellblock_brawl'
      ? [STAFF.officer, STAFF.captain]
      : area === 'vault_heist'
        ? [STAFF.banker]
        : area === 'supermarket_brawl'
          ? [STAFF.grocer]
          : [];
  const fighting = new Set(bout.match.rivals.map((r) => r.spriteKey));
  const man = inCharge.find((m) => !fighting.has(m.spriteKey));
  if (!man) return;
  ensureWrestlerTexture(bout.phaserScene, man.spriteKey, man.appearance, undefined, true, false);
  const watcher = bout.add
    .sprite(0, 0, man.spriteKey, POSE.STAND)
    .setOrigin(0.5, 1)
    .setFlipX(true)
    .setDepth(1)
    .setVisible(false);
  bout.watcher = watcher;
  whenWrestlerTextureReady(man.spriteKey, () => {
    if (watcher.active && bout.watcher === watcher) watcher.setVisible(true);
  });
}
