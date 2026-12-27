// Planning the vault job: who keeps watch, what it pays and what it costs you if it goes wrong.
import { ALL_WRESTLER_LIST, WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { heistLookouts } from '../../systems/heist';
import type { UIManager } from '../UIManager';

/** All this screen may touch of the UI manager. */
export type HeistUI = Pick<UIManager, 'startCustomMatch'>;

/** The man on the vault door. */
const guard = (): string => ALL_WRESTLER_LIST[24]?.id ?? 'w_25';

const names = (): string[] =>
  heistLookouts(gameState.getActiveRoster()).map((w) => WRESTLER_TEMPLATES[w.id]?.name ?? w.id);

export function heistHtml(): string {
  const crew = names();
  const who = crew.length
    ? `<strong>${crew.join(', ')}</strong> ${crew.length === 1 ? 'keeps' : 'keep'} watch. You take the guard.`
    : 'You need a stablemate who is fit and free to keep watch.';
  return `
    <div class="modal-backdrop">
      <div class="jrpg-box modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">PLAN THE JOB</h2>
          <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
        </div>
        <div class="hub-body">
          <div class="jrpg-card" style="padding:10px 12px">
            <div class="card-meta">${who}</div>
            <div class="card-meta" style="margin-top:4px">Win: the vault money, more heat from the cops and a worse name. Lose: <strong style="color:var(--crimson)">county jail</strong>.</div>
          </div>
          <div class="card-grid">
            <button class="btn-retro gold" data-heist="go" ${crew.length ? '' : 'disabled'}>PULL THE JOB</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function bindHeist(ui: HeistUI): void {
  document.querySelector<HTMLButtonElement>('[data-heist]')?.addEventListener('click', () => {
    if (names().length === 0) return;
    sound.playSfx('sfx_bell');
    ui.startCustomMatch(gameState.createAreaMatch('vault_heist', guard()));
  });
}
