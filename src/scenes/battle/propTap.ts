// Tapping something lying on the floor does what its menu button does (owner, December 26, #225).
import { sound } from '../../systems/audio';
import type { BattleScene } from '../BattleScene';

/** All this module may touch of the scene. */
export type PropTapBout = Pick<BattleScene, 'aimedAt' | 'doMenu' | 'floorProps' | 'getMenu'>;

/** Food is thrown; anything else on the floor is "Use the surroundings". Nothing happens if he may not yet. */
export function tapProp(bout: PropTapBout, name: string): void {
  const key = name.startsWith('food_') ? 'food' : 'area';
  if (!bout.aimedAt) return;
  const entry = bout.getMenu(bout.aimedAt).find((e) => e.key === key);
  if (!entry || entry.locked) return;
  sound.playSfx('sfx_menu_confirm');
  bout.doMenu(key, bout.aimedAt);
}

export function makePropsTappable(bout: PropTapBout): void {
  for (const prop of bout.floorProps) {
    prop.sprite.setInteractive({ useHandCursor: true }).on('pointerdown', () => tapProp(bout, prop.name));
  }
}
