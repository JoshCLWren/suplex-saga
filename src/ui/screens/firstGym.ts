// The existing gym's booking area is the first playable career location, not the unfinished city.
import { INDIE_SINGLES_HALL } from '../../data/indieDebut';
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { OPEN_POOL } from '../../data/openPool';
import { gymLadder } from '../../systems/gymLadder';
import { gameState } from '../../systems/gameState';
import { renderGymPurse } from './gymPurse';
import { inHospital, recordHospitalStays } from '../../systems/hospital';
import { sound } from '../../systems/audio';
import { paintFace } from '../wrestlerFaces';
import type { UIManager } from '../UIManager';
import { renderGymTreatment } from './gymTreatment';
import { renderGymDrills } from './gymDrills';
import { renderGymGoal } from './gymGoal';
import { renderGymStandings } from './gymStandings';

type GymUI = Pick<UIManager, 'root' | 'startCustomMatch' | 'renderOverworldHUD'>;

export function renderGym(ui: GymUI): void {
  const data = gameState.data;
  const hero = WRESTLER_TEMPLATES[data.rosterIds[0]];
  const ladder = gymLadder(data);
  const rivals = ladder.challengers;
  const ready = (id: string) => !gameState.isWrestlerJailed(id) && !inHospital(data, id);
  const disclosureSelectors = ['.gym-challengers', '.gym-standings', '.gym-goal-details', '.gym-money-details'];
  const open = new Set(
    disclosureSelectors.filter((selector) => ui.root.querySelector<HTMLDetailsElement>(selector)?.open)
  );
  ui.root.innerHTML = `
    <div class="modal-backdrop gym-lobby">
      <section class="jrpg-box modal-panel gym-panel" aria-label="Gym booking">
        <header class="gym-header">
          <h1 class="modal-title">Chapter 1: The Gym</h1>
          <p class="gym-intro">Singles wrestling · one fall</p>
        </header>
        <div class="gym-hero"><div class="face" data-gym-face="hero"></div><div>
          <h2 data-gym-name="hero"></h2>
          <p>${hero.styles.join(' / ')} · Level ${gameState.getLeadWrestler().level} · ${data.wins} W / ${data.losses} L</p>
          <p>$${data.cash} · Popularity ${data.popularity}</p>
        </div></div>
        <div class="gym-primary-actions">
          <section class="gym-next" aria-label="Next gym match">
            <h2 class="fight-head">NEXT MATCH</h2>
            <p class="gym-champion"></p>
            <p class="gym-ladder-progress"></p>
            <div class="gym-rivals"></div>
            <p class="gym-destination" hidden></p>
          </section>
          <section class="gym-training" aria-label="Training">
            <h2 class="fight-head">TRAINING</h2>
            <div class="gym-drills" aria-label="Coach practice"></div>
          </section>
        </div>
        <div class="gym-disclosures">
          <details class="gym-challengers"><summary>Other challengers</summary><div class="gym-other-rivals"></div></details>
          <section class="gym-rankings" aria-label="Gym standings"></section>
          <details class="gym-goal-details"><summary class="gym-goal-summary">Career goal</summary>
            <section class="gym-goal" aria-label="Career goal"></section>
          </details>
          <details class="gym-money-details"><summary class="gym-money-summary">Earnings &amp; treatment</summary>
            <section class="gym-purse" aria-label="Match purse"></section>
            <section class="gym-treatment" aria-label="Injury treatment" hidden></section>
          </details>
        </div>
        <p class="gym-news" role="status"></p>
      </section>
    </div>`;
  function portrait(box: HTMLElement, id: string): void {
    const cell = OPEN_POOL.find(([model]) => model === WRESTLER_TEMPLATES[id].appearance.model)?.[2];
    if (cell !== undefined) paintFace(box, cell);
  }
  const name = ui.root.querySelector<HTMLElement>('[data-gym-name=hero]')!;
  name.textContent = hero.name;
  portrait(ui.root.querySelector<HTMLElement>('[data-gym-face=hero]')!, hero.id);
  renderGymPurse(ui.root.querySelector<HTMLElement>('.gym-purse')!, Boolean(ladder.next));
  renderGymStandings(ui.root.querySelector<HTMLElement>('.gym-rankings')!);
  renderGymTreatment(ui.root.querySelector<HTMLElement>('.gym-treatment')!, () => ui.renderOverworldHUD());
  renderGymGoal(ui.root.querySelector<HTMLElement>('.gym-goal')!);
  renderGymDrills(ui.root.querySelector<HTMLElement>('.gym-drills')!, (match) => ui.startCustomMatch(match));
  const list = ui.root.querySelector<HTMLElement>('.gym-rivals')!;
  const other = ui.root.querySelector<HTMLElement>('.gym-other-rivals')!;
  // Keep the progress and treatment warning readable before opening the details.
  const goal = data.activeGoalOffer?.good;
  if (goal)
    ui.root.querySelector<HTMLElement>('.gym-goal-summary')!.textContent =
      'Career goal · ' + goal.title + ' ' + goal.progress + '/' + goal.target;
  const fighter = gameState.getLeadWrestler();
  const injured = fighter.neckInjury || fighter.injuries.length > 0;
  if (injured) {
    ui.root.querySelector<HTMLElement>('.gym-money-summary')!.textContent = 'Treatment needed · Earnings';
    open.add('.gym-money-details');
  }
  for (const selector of disclosureSelectors) {
    const detail = ui.root.querySelector<HTMLDetailsElement>(selector);
    if (detail) detail.open = open.has(selector);
  }
  ui.root.querySelector<HTMLElement>('.gym-champion')!.textContent = ladder.complete
    ? 'Gym Champion: ' + hero.name + ' (You)'
    : 'Gym Champion: ' + (ladder.champion ? WRESTLER_TEMPLATES[ladder.champion.id].name : 'Vacant');
  ui.root.querySelector<HTMLElement>('.gym-ladder-progress')!.textContent = ladder.complete
    ? `Chapter 1 complete! ${rivals.length}/${rivals.length} challengers defeated. Train or rematch the final challenger.`
    : 'Defeat each challenger to reach the champion. ' +
      rivals.filter((r) => r.beaten).length +
      '/' +
      rivals.length +
      ' won.';
  // No travel control: the indie booking exists in legacy career, but only the gym
  // has a supported 3D venue. Do not send champions back into unfinished 2D rooms.
  if (ladder.complete) {
    const destination = ui.root.querySelector<HTMLElement>('.gym-destination')!;
    destination.textContent = 'Next venue: ' + INDIE_SINGLES_HALL + '. Bookings are not open yet.';
    destination.hidden = false;
  }
  // The completed ladder keeps its original numbering, but the one available rematch
  // is the first visible row rather than buried below eight defeated challengers.
  const rows = ladder.complete ? [...rivals.slice(-1), ...rivals.slice(0, -1)] : rivals;
  for (const { id, stable, matchup, beaten, attack, defense } of rows) {
    const index = rivals.findIndex((rival) => rival.id === id);
    const row = document.createElement('button');
    const isNext = id === ladder.next?.id;
    row.className = 'btn-retro gym-rival' + (isNext ? ' primary' : '');
    row.type = 'button';
    row.disabled = !isNext || !ready(id);
    row.dataset.gymOpponent = id;
    const face = document.createElement('span');
    face.className = 'face';
    portrait(face, id);
    const text = document.createElement('span');
    const status = isNext
      ? ready(id)
        ? ladder.complete
          ? 'Rematch'
          : 'Fight next'
        : 'Recovering'
      : beaten
        ? 'Defeated'
        : 'Locked';
    text.textContent =
      index +
      1 +
      '. ' +
      WRESTLER_TEMPLATES[id].name +
      ' · ' +
      WRESTLER_TEMPLATES[id].styles.join(' / ') +
      ' · ' +
      matchup +
      ' (you ×' +
      attack +
      ', rival ×' +
      defense +
      ' damage) · ' +
      status;
    row.append(face, text);
    row.onclick = () => {
      sound.playSfx('sfx_menu_confirm');
      ui.startCustomMatch(gameState.createMatchAgainstWrestler(id, stable, { forcedFormat: '1v1' }));
    };
    (isNext ? list : other).append(row);
  }
  // Do not skip the next challenger when he is recovering.
  if (ladder.next && inHospital(data, ladder.next.id)) {
    const rest = document.createElement('button');
    rest.className = 'btn-retro primary';
    rest.textContent = 'Rest one day';
    rest.onclick = () => {
      recordHospitalStays(data, []);
      gameState.pushNews('Rest day. Check who is fit to fight again.');
      void gameState.saveNow();
      ui.renderOverworldHUD();
    };
    list.append(rest);
  }
  ui.root.querySelector<HTMLElement>('.gym-news')!.textContent = data.recentNews[0] ?? '';
}
