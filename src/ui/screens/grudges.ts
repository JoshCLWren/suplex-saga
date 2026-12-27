// Grudge matches from street scuffles, on top of the booking screen.
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { inHospital } from '../../systems/hospital';
import type { UIManager } from '../UIManager';

export type GrudgeUI = Pick<UIManager, 'renderOverworldHUD' | 'startCustomMatch'>;

export function grudgeRowsHtml(): string {
  const rows = gameState.data.grudges
    // A man you have since signed is not somebody to fight
    .filter((g) => !gameState.data.rosterIds.includes(g.wrestlerId))
    .map((g) => {
      const name = WRESTLER_TEMPLATES[g.wrestlerId]?.name ?? g.wrestlerId;
      const jailed = gameState.isWrestlerJailed(g.wrestlerId);
      const laidUp = inHospital(gameState.data, g.wrestlerId);
      return `
        <button class="fight-row" data-grudge="${g.wrestlerId}" ${jailed || laidUp ? 'disabled' : ''}>
          <span><b>${name}</b><small>${jailed ? 'In County Jail. Settle it when he is out' : laidUp ? 'In the hospital. Settle it when he is out' : 'You scuffled on the street'}</small></span>
          <em>Free</em>
        </button>`;
    })
    .join('');
  return rows ? `<h3 class="fight-head">GRUDGE MATCHES</h3>${rows}` : '';
}

export function bindGrudges(ui: GrudgeUI): void {
  document.querySelectorAll<HTMLButtonElement>('[data-grudge]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const grudge = gameState.data.grudges.find((g) => g.wrestlerId === btn.dataset.grudge);
      if (!grudge) return;
      const match = gameState.createMatchAgainstWrestler(grudge.wrestlerId, grudge.stableId, { forcedFormat: '1v1' });
      if (!match) {
        sound.playSfx('sfx_timing_miss');
        ui.renderOverworldHUD();
        return;
      }
      sound.playSfx('sfx_bell');
      ui.startCustomMatch(match);
    });
  });
}
