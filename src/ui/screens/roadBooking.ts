import { INDIE_SINGLES_HALL } from '../../data/indieDebut';
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { gameState } from '../../systems/gameState';
import { inHospital, recordHospitalStays } from '../../systems/hospital';
import { roadChallenger } from '../../systems/roadDebut';
import type { UIManager } from '../UIManager';

export function renderRoadBooking(host: HTMLElement, ui: Pick<UIManager, 'startCustomMatch' | 'renderOverworldHUD'>) {
  host.hidden = false;
  if (gameState.data.roadDebut?.won) {
    host.textContent = 'Road debut won · ' + INDIE_SINGLES_HALL;
    return;
  }
  const foe = roadChallenger(gameState.data);
  if (!foe) {
    host.hidden = true;
    return;
  }
  const button = document.createElement('button');
  const recovering = inHospital(gameState.data, foe.id);
  button.type = 'button';
  button.className = 'btn-retro primary';
  button.dataset.roadOpponent = foe.id;
  const opponent = WRESTLER_TEMPLATES[foe.id].name;
  host.textContent = 'Road debut · ' + INDIE_SINGLES_HALL + ' · One fall';
  button.textContent = recovering ? opponent + ' is recovering · Rest one day' : 'Fight ' + opponent + ' at the hall';
  button.disabled = gameState.isWrestlerJailed(foe.id);
  button.onclick = () => {
    if (recovering) {
      recordHospitalStays(gameState.data, []);
      void gameState.saveNow();
      ui.renderOverworldHUD();
      return;
    }
    const match = gameState.createRoadDebut(foe.id, foe.stable);
    if (match) ui.startCustomMatch(match);
  };
  host.append(document.createElement('br'), button);
}
