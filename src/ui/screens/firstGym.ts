// The existing gym's booking area is the first playable career location, not the unfinished city.
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { OPEN_POOL } from '../../data/openPool';
import { isGymBookableModel } from '../../data/firstGym';
import { gameState } from '../../systems/gameState';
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
  const rivals = data.rivalStables
    .flatMap((stable) => stable.memberIds.map((id) => ({ id, stable: stable.id })))
    .filter(({ id }) => isGymBookableModel(WRESTLER_TEMPLATES[id]?.appearance.model ?? ''));
  const ready = (id: string) => !gameState.isWrestlerJailed(id) && !inHospital(data, id);
  ui.root.innerHTML = `
    <div class="modal-backdrop gym-lobby">
      <section class="jrpg-box modal-panel gym-panel" aria-label="Gym booking">
        <h1 class="modal-title">THE GYM</h1>
        <p class="gym-intro">Singles wrestling · one fall</p>
        <div class="gym-hero"><div class="face" data-gym-face="hero"></div><div>
          <h2 data-gym-name="hero"></h2>
          <p>Level ${gameState.getLeadWrestler().level} · ${data.wins} W / ${data.losses} L</p>
          <p>$${data.cash} · Popularity ${data.popularity}</p>
        </div></div>
        <section class="gym-rankings" aria-label="Gym standings"></section>
        <section class="gym-treatment" aria-label="Injury treatment" hidden></section>
        <section class="gym-goal" aria-label="Career goal"></section>
        <section class="gym-drills" aria-label="Conditioning drills"></section>
        <h2 class="fight-head">BOOK A SINGLES BOUT</h2>
        <div class="gym-rivals"></div>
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
  renderGymStandings(ui.root.querySelector<HTMLElement>('.gym-rankings')!);
  renderGymTreatment(ui.root.querySelector<HTMLElement>('.gym-treatment')!, () => ui.renderOverworldHUD());
  renderGymGoal(ui.root.querySelector<HTMLElement>('.gym-goal')!);
  renderGymDrills(ui.root.querySelector<HTMLElement>('.gym-drills')!, () => ui.renderOverworldHUD());
  const list = ui.root.querySelector<HTMLElement>('.gym-rivals')!;
  for (const { id, stable } of rivals) {
    const row = document.createElement('button');
    row.className = 'btn-retro gym-rival';
    row.type = 'button';
    row.disabled = !ready(id);
    row.dataset.gymOpponent = id;
    const face = document.createElement('span');
    face.className = 'face';
    portrait(face, id);
    const text = document.createElement('span');
    text.textContent = WRESTLER_TEMPLATES[id].name + (row.disabled ? ' · recovering' : ' · Singles');
    row.append(face, text);
    row.onclick = () => {
      sound.playSfx('sfx_menu_confirm');
      ui.startCustomMatch(gameState.createMatchAgainstWrestler(id, stable, { forcedFormat: '1v1' }));
    };
    list.append(row);
  }
  // In this small first slice, if all bookable rivals are recovering there are no bouts to
  // advance their existing recovery counters. A rest day is then the only available action.
  if (rivals.length && rivals.every(({ id }) => inHospital(data, id))) {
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
