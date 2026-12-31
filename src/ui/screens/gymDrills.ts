import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { canRunGymDrill, RING_DRILL_REWARD } from '../../systems/gymDrills';

export function renderGymDrills(host: HTMLElement, refresh: () => void): void {
  host.replaceChildren();
  const id = gameState.data.rosterIds[0];
  const available = () =>
    gameState.screen === 'playing' && canRunGymDrill(gameState.data, id) && !gameState.isWrestlerJailed(id);
  const { staGain, hpGain, cashEarned } = RING_DRILL_REWARD;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn-retro gold hud-btn-sm';
  button.dataset.gymDrill = 'true';
  button.textContent = 'Run Conditioning Drill';
  button.disabled = !available();
  button.onclick = () => {
    if (button.disabled || !available()) return;
    button.disabled = true;
    const result = gameState.applyRingDrillsResult(id);
    if (result.cashEarned > 0) sound.playSfx('sfx_train');
    refresh();
  };
  const note = document.createElement('p');
  const reward = `+${staGain} max stamina, +${hpGain} max HP and $${cashEarned} pay.`;
  note.textContent = button.disabled
    ? `Drill used: ${reward} Complete a match to train again.`
    : `${reward} One drill between matches.`;
  host.append(button, note);
}
