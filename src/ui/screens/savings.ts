// The teller window: put money away, or take it back out.
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { deposit, SAVINGS_STEP, savingsOf, withdraw } from '../../systems/savings';
import type { UIManager } from '../UIManager';

/** All this screen may touch of the UI manager. */
export type SavingsUI = Pick<UIManager, 'renderOverworldHUD'>;

export function savingsHtml(): string {
  const d = gameState.data;
  const saved = savingsOf(d);
  const button = (act: 'deposit' | 'withdraw', amount: number, label: string, on: boolean) =>
    `<button class="btn-retro ${act === 'deposit' ? 'gold' : ''}" data-teller="${act}" data-amount="${amount}" ${on ? '' : 'disabled'}>${label}</button>`;
  return `
    <div class="modal-backdrop">
      <div class="jrpg-box modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">TELLER WINDOW</h2>
          <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
        </div>
        <div class="hub-body">
          <div class="jrpg-card" style="padding:10px 12px">
            <div class="stat-row">
              <span>IN YOUR POCKET: <strong style="color:var(--gold)">$${d.cash}</strong></span>
              <span>IN THE BANK: <strong style="color:var(--emerald)">$${saved}</strong></span>
            </div>
            <div class="card-meta" style="margin-top:4px">Money in the bank can't be taken off you in a mugging or spent on bail.</div>
          </div>
          <div class="card-grid">
            ${button('deposit', SAVINGS_STEP, `DEPOSIT $${SAVINGS_STEP}`, d.cash >= SAVINGS_STEP)}
            ${button('deposit', d.cash, 'DEPOSIT ALL', d.cash > 0)}
            ${button('withdraw', SAVINGS_STEP, `WITHDRAW $${SAVINGS_STEP}`, saved >= SAVINGS_STEP)}
            ${button('withdraw', saved, 'WITHDRAW ALL', saved > 0)}
          </div>
        </div>
      </div>
    </div>
  `;
}

export function bindSavings(ui: SavingsUI): void {
  document.querySelectorAll<HTMLButtonElement>('[data-teller]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const move = btn.dataset.teller === 'deposit' ? deposit : withdraw;
      if (move(gameState.data, Number(btn.dataset.amount)) === 0) return;
      void gameState.saveNow();
      sound.playSfx('sfx_menu_confirm');
      ui.renderOverworldHUD();
    });
  });
}
