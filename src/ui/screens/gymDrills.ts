import { gameState } from '../../systems/gameState';
import { canRunGymDrill, conditioningStamina } from '../../systems/gymDrills';
import { buildPracticeMatch } from '../../systems/practice/booking';
import { PRACTICE_REWARD } from '../../systems/practice/reward';
import type { MatchDef } from '../../types';

/** A real practice bout, not a separate timing minigame. The same challenge is offered until completed. */
export function renderGymDrills(host: HTMLElement, start: (match: MatchDef) => void): void {
  host.replaceChildren();
  const data = gameState.data;
  const id = data.rosterIds[0];
  const build = () =>
    gameState.screen === 'playing' &&
    data === gameState.data &&
    !gameState.isWrestlerJailed(id) &&
    gameState.getActiveRoster().some((w) => w.id === id)
      ? buildPracticeMatch(data)
      : undefined;
  const match = build();
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn-retro gold hud-btn-sm';
  button.dataset.gymPractice = 'true';
  button.textContent = 'Practice With Coach';
  button.disabled = !match;
  const note = document.createElement('p');
  const stamina = conditioningStamina(data, id);
  note.textContent = match
    ? match.name.replace('Coach Practice: ', '') +
      '. Earn ' +
      PRACTICE_REWARD.xp +
      ' XP and +' +
      PRACTICE_REWARD.stamina +
      ' stamina next match on success. Retry freely.'
    : !canRunGymDrill(data, id)
      ? 'Practice completed for this interval. Fight a match to train again.' +
        (stamina ? ' +' + stamina + ' stamina next match.' : '')
      : 'Practice unavailable: the wrestler or required moves are not ready.';
  button.onclick = () => {
    if (button.disabled) return;
    const current = build();
    if (!current) {
      button.disabled = true;
      note.textContent = 'Practice is no longer available.';
      return;
    }
    button.disabled = true;
    start(current);
  };
  host.append(button, note);
}
