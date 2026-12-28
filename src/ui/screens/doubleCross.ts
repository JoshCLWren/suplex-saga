// A man walking out on the stable.
import { ALL_WRESTLER_LIST, WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { betrayalNotes } from '../../systems/betrayalStakes';
import { talkHtml } from '../talk';
import { gameState } from '../../systems/gameState';
import type { UIManager } from '../UIManager';

/** All this screen may touch of the UI manager. */
export type DoubleCrossUI = Pick<UIManager, 'closeModal' | 'getDojoScene' | 'startCustomMatch'>;

export function doubleCrossHtml(_ui: DoubleCrossUI): string {
  if (!gameState.data.pendingDoubleCrossId) return '';
  const tpl = WRESTLER_TEMPLATES[gameState.data.pendingDoubleCrossId] ?? ALL_WRESTLER_LIST[1];
  return talkHtml({
    who: tpl,
    about: `Just walked out on ${gameState.data.stableName}`,
    says: "I'm done taking orders from you! You and me, in the ring, right now!",
    note: betrayalNotes(gameState.data, gameState.data.pendingDoubleCrossId)
      .map((n) => `<div><strong>${n.label}:</strong> ${n.text}</div>`)
      .join(''),
    buttons: `<button id="btn-accept-double-cross" class="btn-retro primary">Grudge match. Let's go</button>
      <button id="btn-decline-double-cross" class="btn-retro">Walk away<small>He leaves and takes anyone who follows</small></button>`,
  });
}

export function bindDoubleCross(ui: DoubleCrossUI): void {
  // Double-Cross Challenge
  document.getElementById('btn-accept-double-cross')?.addEventListener('click', () => {
    const tcId = gameState.data.pendingDoubleCrossId;
    if (tcId) {
      sound.playSfx('sfx_bell');
      const dcMatch = gameState.createDoubleCrossMatch(tcId);
      if (!dcMatch && gameState.canTriggerPendingDoubleCross()) {
        // Unexpected booking failure even while both are free: clear pending to prevent infinite reopen loop
        gameState.data.pendingDoubleCrossId = null;
        gameState.data.pendingBetrayalReason = null;
      }
      ui.startCustomMatch(dcMatch);
    } else {
      ui.closeModal();
    }
  });

  document.getElementById('btn-decline-double-cross')?.addEventListener('click', () => {
    sound.playSfx('sfx_menu_move');
    const msg = gameState.declineDoubleCross();
    if (msg) ui.getDojoScene()?.game.events.emit('dojo-news', msg);
    ui.closeModal();
  });
}
