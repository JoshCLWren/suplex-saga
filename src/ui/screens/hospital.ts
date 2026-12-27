// The hospital line on a partner's card: how long he is in, and what it costs to leave now.
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { checkOut, checkOutCost } from '../../systems/hospital';
import { shortBy } from './shortBy';
import type { SaveData } from '../../types';
import type { UIManager } from '../UIManager';

export function hospitalRowHtml(data: SaveData, id: string): string {
  const left = data.wrestlers[id]?.hospitalMatches ?? 0;
  const cost = checkOutCost(data, id);
  const canPay = data.cash >= cost;
  return `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
      <span class="badge-danger">MISSES ${left} MORE ${left === 1 ? 'MATCH' : 'MATCHES'}</span>
      <button class="btn-retro gold hud-btn-sm" data-check-out="${id}" ${canPay ? '' : 'disabled'}>${canPay ? `CHECK OUT ($${cost})` : `CHECK OUT IS ${shortBy(cost, data.cash)}`}</button>
    </div>`;
}

export function bindHospital(ui: Pick<UIManager, 'renderOverworldHUD'>): void {
  document.querySelectorAll<HTMLButtonElement>('[data-check-out]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (checkOut(gameState.data, btn.dataset.checkOut!)) {
        void gameState.saveNow();
        sound.playSfx('sfx_timing_perfect');
        ui.renderOverworldHUD();
      }
    });
  });
}
