import { FIRST_GYM_ACTIVE } from '../data/firstGym';
import { gymCareerProfile } from '../data/gymProfiles';
import { restoreWrestlerTemplate } from '../data/roster';
import { getMatchups } from '../data/styles';
import { sound } from '../systems/audio';
import { paintFace } from './wrestlerFaces';
import { showWrestlerPreview, disposeWrestlerPreview } from './wrestlerPreview';
import type { WrestlingStyle, WrestlerTemplate } from '../types';

const STYLE_DETAILS: Record<WrestlingStyle, string> = {
  'Strong Style': 'Hard strikes and forceful grappling.',
  'High Flyer': 'Speed, aerial attacks and quick changes of direction.',
  Technician: 'Precise throws, positioning and counters.',
  Submission: 'Control on the mat and holds that wear an opponent down.',
  Brawler: 'Close-range punches, chops and kicks.',
  Powerhouse: 'Heavy lifts and high-impact throws.',
  Giant: 'Size and strength over quick movement.',
  Hardcore: 'Rough, physical wrestling.',
  Showman: 'Flashy offence and crowd-pleasing moves.',
  'Dirty Heel': 'Rule-bending tactics and opportunistic attacks.',
  Supernatural: 'An unusual style built around surprise.',
  Jobber: 'A straightforward underdog style.',
};

const NAME_MAX = 22;
/** Names end up inside menus and headlines, so anything that could be markup is dropped. */
export function cleanName(raw: string, fallback: string): string {
  const name = raw
    .replace(/<[^>]*>?|[>&"`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NAME_MAX);
  return name || fallback;
}

/** The player chooses one of the actual gym wrestlers, not a profile to reroll. */
export function openCreateWrestler(
  root: HTMLElement,
  onStart: (hero: WrestlerTemplate, stableName: string) => void
): void {
  root.innerHTML = `
    <div class="create career-select" role="dialog" aria-label="Choose your wrestler">
      <section class="career-roster">
        <h2>Choose your wrestler</h2>
        <p>Pick a fighter to see his style and stats.</p>
        <div class="career-cards" data-c="cards"></div>
      </section>
      <section class="jrpg-box create-side career-detail" data-c="detail" hidden>
        <button type="button" class="btn-retro" data-c="back">BACK TO ROSTER</button>
        <div class="create-stage career-preview">
          <div class="create-figure"><div class="face" data-c="face" aria-hidden="true"></div></div>
        </div>
        <h2 data-c="name"></h2>
        <div class="create-stats create-vitals" data-c="vitals"></div>
        <div class="create-scroll create-type">
          <p data-c="bio"></p>
          <div data-c="styles"></div>
          <div class="create-vs">
            <div class="create-strong"><b>STRONG AGAINST</b><span data-c="strong"></span></div>
            <div class="create-weak"><b>WEAK TO</b><span data-c="weak"></span></div>
          </div>
          <div class="create-stats" data-c="stats"></div>
        </div>
        <button class="btn-retro primary create-start" data-c="start" disabled>START MY CAREER</button>
      </section>
    </div>
  `;
  const container = root.querySelector<HTMLElement>('.career-select')!;
  container.addEventListener('keydown', (e) => e.stopPropagation());
  const get = <T extends HTMLElement>(key: string) => root.querySelector<T>(`[data-c="${key}"]`)!;
  const start = get<HTMLButtonElement>('start');
  const detail = get('detail');
  let hero: WrestlerTemplate | undefined;
  let selected: HTMLButtonElement | undefined;
  const bar = (label: string, value: number, max: number) =>
    `<div><span>${label} ${value}</span><i style="--v:${Math.round(Math.min(1, value / max) * 100)}%"></i></div>`;

  for (const [model, name, cell] of FIRST_GYM_ACTIVE) {
    const profile = gymCareerProfile(model);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'face-tile career-card';
    card.dataset.modelId = model;
    card.setAttribute('aria-pressed', 'false');
    const face = document.createElement('span');
    face.className = 'face';
    const caption = document.createElement('span');
    caption.textContent = name;
    const style = document.createElement('small');
    style.textContent = profile.styles.join(' / ');
    caption.append(document.createElement('br'), style);
    card.append(face, caption);
    paintFace(face, cell);
    card.addEventListener('click', () => {
      sound.playSfx('sfx_menu_move');
      selected?.setAttribute('aria-pressed', 'false');
      selected = card;
      card.setAttribute('aria-pressed', 'true');
      hero = gymCareerProfile(model);
      const stats = hero.baseStats;
      const { strong, weak } = getMatchups(hero.styles);
      get('name').textContent = hero.name;
      get('bio').textContent = hero.bio;
      get('styles').replaceChildren(
        ...hero.styles.map((value) => {
          const line = document.createElement('div');
          line.textContent = value + ': ' + STYLE_DETAILS[value];
          return line;
        })
      );
      get('strong').textContent = strong.join(', ') || 'None';
      get('weak').textContent = weak.join(', ') || 'None';
      get('vitals').innerHTML = bar('Health', stats.maxHp, 195) + bar('Stamina', stats.maxSta, 105);
      get('stats').innerHTML =
        bar('Striking', stats.strike, 32) +
        bar('Throwing', stats.grapple, 34) +
        bar('Toughness', stats.def, 21) +
        bar('Speed', stats.spd, 27);
      paintFace(get('face'), cell);
      detail.hidden = false;
      showWrestlerPreview(get('face'), model);
      container.classList.add('selected');
      start.disabled = false;
      get('back').focus();
    });
    get('cards').append(card);
  }
  get('back').addEventListener('click', () => {
    disposeWrestlerPreview(get('face'));
    detail.hidden = true;
    container.classList.remove('selected');
    selected?.focus();
  });
  start.addEventListener('click', () => {
    if (!hero || start.disabled) return;
    start.disabled = true;
    disposeWrestlerPreview(get('face'));
    restoreWrestlerTemplate(hero);
    // The existing save needs an internal player stable identifier; it is not a creation choice.
    onStart(hero, hero.name);
  });
}
