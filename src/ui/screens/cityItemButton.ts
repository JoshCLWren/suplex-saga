// The map button that drinks a shake or sniffs the salts when the captain is hurt.
import { ITEMS } from '../../data/roster';
import { showOverworldFloat } from '../../scenes/dojo/floatText';
import { sound } from '../../systems/audio';
import { nextCityItem, useCityItem } from '../../systems/cityItems';
import { gameState } from '../../systems/gameState';
import type { UIManager } from '../UIManager';

/** All this button may touch of the UI manager. */
export type CityItemUI = Pick<UIManager, 'getDojoScene' | 'renderOverworldHUD'>;

export function cityItemButtonHtml(ui: CityItemUI, classes: string): string {
  const health = ui.getDojoScene()?.getPlayerHpInfo();
  const item = nextCityItem(gameState.data.inventory);
  if (!health || !item || health.hp >= health.maxHp) return '';
  return `<button id="btn-ow-item" class="${classes}">${ITEMS[item].name.toUpperCase()} (${gameState.data.inventory[item]})</button>`;
}

export function bindCityItemButton(ui: CityItemUI): void {
  // Touch-down, like the other map actions: the HUD can redraw mid-tap
  document.getElementById('btn-ow-item')?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const dojo = ui.getDojoScene();
    if (!dojo) return;
    const used = useCityItem(gameState.data.inventory, dojo.playerHp, dojo.playerMaxHp);
    if (used) {
      sound.unlock();
      sound.playSfx('sfx_menu_confirm');
      const gain = Math.round(used.hp - dojo.playerHp);
      dojo.playerHp = used.hp;
      showOverworldFloat(dojo, dojo.player.x, dojo.player.y - 95 * dojo.people, `+${gain} HP`, '#2ed573');
      void gameState.saveNow();
    }
    ui.renderOverworldHUD();
  });
}
