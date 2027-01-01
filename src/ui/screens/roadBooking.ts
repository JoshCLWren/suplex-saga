import { INDIE_SINGLES_HALL } from '../../data/indieDebut';
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { gameState } from '../../systems/gameState';
import { inHospital, recordHospitalStays } from '../../systems/hospital';
import { roadCard } from '../../systems/roadDebut';
import type { UIManager } from '../UIManager';

export function renderRoadBooking(host: HTMLElement, ui: Pick<UIManager, 'startCustomMatch' | 'renderOverworldHUD'>) {
  host.hidden = false;
  const card = roadCard(gameState.data);
  if (!card) {
    host.hidden = true;
    return;
  }
  const foe = card.next;
  const caption = 'Chapter 2 · ' + INDIE_SINGLES_HALL + ' · ' + card.wins + '/' + card.fixtures.length + ' won';
  if (!foe) {
    host.textContent = caption + ' · Card complete!';
    return;
  }
  const button = document.createElement('button');
  const recovering = inHospital(gameState.data, foe.id);
  button.type = 'button';
  button.className = 'btn-retro primary';
  button.dataset.roadOpponent = foe.id;
  const opponent = WRESTLER_TEMPLATES[foe.id].name;
  host.textContent = caption;
  button.textContent = recovering
    ? opponent + ' is recovering · Rest one day'
    : 'Fight ' + opponent + ' · ' + foe.matchup + ' (you ×' + foe.attack + ', rival ×' + foe.defense + ')';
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
