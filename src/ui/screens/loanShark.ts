// The loan shark: borrow and pay back in the bank, or answer his man out on the street.
import { ALL_WRESTLER_LIST } from '../../data/roster';
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { inHospital } from '../../systems/hospital';
import {
  borrow,
  COLLECTOR_ID,
  LOAN_AMOUNTS,
  LOAN_MATCHES,
  loanOverdue,
  matchesLeft,
  owedBack,
  payBack,
  pickCollector,
} from '../../systems/loanShark';
import type { UIManager } from '../UIManager';

/** All this screen may touch of the UI manager. */
export type LoanSharkUI = Pick<UIManager, 'renderOverworldHUD' | 'closeModal' | 'startCustomMatch'>;

/** His man has caught you: overdue, and out on the street. */
const jumped = (): boolean => loanOverdue(gameState.data) && gameState.data.currentRoom === 'streets';

function offerHtml(): string {
  const d = gameState.data;
  if (!d.loan) {
    const buttons = LOAN_AMOUNTS.map(
      (amount) =>
        `<button class="btn-retro gold" data-shark="${amount}">TAKE $${amount}, OWE $${owedBack(amount)}</button>`
    ).join('');
    return `<div class="card-meta">Cash now. Pay half as much again within ${LOAN_MATCHES} matches, or his men find you on the street.</div>
          <div class="card-grid">${buttons}</div>`;
  }
  const left = matchesLeft(d);
  const due = left === 0 ? "You're late." : `Due in ${left} ${left === 1 ? 'match' : 'matches'}.`;
  const pay = Math.min(d.cash, d.loan.owed);
  const fight = jumped() ? '<button class="btn-retro" data-shark="fight">FIGHT HIS MAN</button>' : '';
  return `<div class="card-meta">You owe <strong style="color:var(--crimson)">$${d.loan.owed}</strong>. ${due}</div>
          <div class="card-grid">
            <button class="btn-retro gold" data-shark="pay" ${pay > 0 ? '' : 'disabled'}>PAY $${pay}</button>
            ${fight}
          </div>`;
}

export function loanSharkHtml(): string {
  // no CLOSE while his man stands in front of you
  const close = jumped() ? '' : '<button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>';
  return `
    <div class="modal-backdrop">
      <div class="jrpg-box modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">${jumped() ? "THE SHARK'S MAN" : 'LOAN SHARK'}</h2>
          ${close}
        </div>
        <div class="hub-body">
          <div class="jrpg-card" style="padding:10px 12px">${offerHtml()}</div>
        </div>
      </div>
    </div>
  `;
}

function fightCollector(ui: LoanSharkUI): void {
  const away = (id: string) => gameState.isWrestlerJailed(id) || inHospital(gameState.data, id);
  const id = pickCollector(
    gameState.data,
    ALL_WRESTLER_LIST.map((w) => w.id),
    away,
    Math.random()
  );
  const match = id ? gameState.createMatchAgainstWrestler(id, null, { forcedFormat: '1v1' }) : null;
  if (match) {
    match.id = `${COLLECTOR_ID}${id}`;
    match.name = "THE SHARK'S MAN";
    match.description = 'Lose and he takes what you owe out of your pocket.';
    match.rewardCash = 0;
  }
  sound.playSfx('sfx_bell');
  ui.startCustomMatch(match);
}

export function bindLoanShark(ui: LoanSharkUI): void {
  document.querySelectorAll<HTMLButtonElement>('[data-shark]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.shark;
      if (act === 'fight') return fightCollector(ui);
      const wasJumped = jumped();
      const amount = LOAN_AMOUNTS.find((a) => String(a) === act);
      if (amount) borrow(gameState.data, amount);
      else payBack(gameState.data);
      void gameState.saveNow();
      sound.playSfx('sfx_menu_confirm');
      // paid off on the spot: his man leaves you be
      if (wasJumped && !gameState.data.loan) ui.closeModal();
      else ui.renderOverworldHUD();
    });
  });
}
