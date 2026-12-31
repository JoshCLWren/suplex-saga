import {
  ALL_WRESTLER_LIST,
  generateRandomStableName,
  shuffleWrestlerTemplate,
  WRESTLER_TEMPLATES,
} from '../data/roster';
import { getMatchups } from '../data/styles';
import { sound } from '../systems/audio';
import { OPEN_POOL, PACKED_FIGHTER_POOL, OPEN_FIGHTER_POOL, type PoolRow } from '../data/openPool';
import { openFacePicker, paintFace } from './wrestlerFaces';
import type { Archetype, WrestlerTemplate } from '../types';

const TYPES: Record<Archetype, string> = {
  'All-Rounder': 'Good at everything, best at nothing. The easiest type to start with.',
  Powerhouse: 'Lifts men over his head and drops them. Strong, but slow and quick to tire.',
  'High-Flyer': 'Fast, with the best dives. Falls apart if somebody catches him.',
  Technician: 'Smooth throws and counters, with plenty of stamina.',
  Brawler: 'Punches, kicks and more punches. The hardest striker there is.',
  Submissionist: 'Wears men down on the mat until they tap out.',
  Showman: 'Quick on his feet and loved by the crowd.',
  Giant: 'Huge health and huge throws, but slow with little stamina.',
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

/** The new-game screen: the player picks which man to be, renames him and gives him a type. */
export function openCreateWrestler(
  root: HTMLElement,
  onStart: (hero: WrestlerTemplate, stableName: string) => void,
  choices: readonly PoolRow[] = PACKED_FIGHTER_POOL
): void {
  const id = ALL_WRESTLER_LIST[0].id;
  let hero = shuffleWrestlerTemplate(id, 'All-Rounder');
  let stable = generateRandomStableName();
  const randomMan = () => choices[Math.floor(Math.random() * choices.length)][0];
  /** Makes the hero this character, under his name. */
  const become = (model: string) => {
    const [, name] = OPEN_POOL.find(([id]) => id === model)!;
    hero.name = name;
    hero.appearance = { ...hero.appearance, model };
  };
  become(choices.length === 2 ? choices[0][0] : randomMan());

  root.innerHTML = `
    <div class="create" role="dialog" aria-label="Create your wrestler">
      <div class="create-stage">
        <div class="create-figure"><button type="button" class="face" data-c="face" aria-label="Choose wrestler from preview"></button></div>
        <div class="create-stage-btns">
          <button class="btn-retro hud-btn-sm primary" data-c="choose">CHOOSE WRESTLER</button>
          <button class="btn-retro hud-btn-sm" data-c="look">RANDOM ONE</button>
        </div>
      </div>
      <div class="jrpg-box create-side">
        <div class="create-names">
        <label class="create-field"><span>NAME</span><input data-c="name" aria-label="Wrestler name" maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false" /><button class="btn-retro" data-c="reroll" aria-label="Whole new random wrestler">🎲</button></label>
        <label class="create-field"><span>STABLE</span><input data-c="stable" aria-label="Stable name" maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false" /><button class="btn-retro" data-c="restable" aria-label="Random stable name">🎲</button></label>
        </div>
        <div class="create-stats create-vitals" data-c="vitals"></div>
        <div class="create-scroll">
        <div class="create-types">${Object.keys(TYPES)
          .map((t) => `<button class="btn-retro" data-type="${t}">${t}</button>`)
          .join('')}</div>
        <div class="create-type" data-c="info"></div>
        </div>
        <button class="btn-retro primary create-start" data-c="start">START MY CAREER</button>
      </div>
    </div>
  `;
  // The title-screen global keyboard shortcut must not swallow native form/button keys here.
  root.querySelector('.create')?.addEventListener('keydown', (e) => e.stopPropagation());
  const get = <T extends HTMLElement>(key: string) => root.querySelector<T>(`[data-c="${key}"]`)!;
  const nameEl = get<HTMLInputElement>('name');
  const stableEl = get<HTMLInputElement>('stable');

  const bar = (label: string, value: number, max: number) =>
    `<div>${label}<i style="--v:${Math.round(Math.min(1, value / max) * 100)}%"></i></div>`;

  const draw = () => {
    paintFace(get('face'), OPEN_POOL.find(([id]) => id === hero.appearance.model)![2]);
    root
      .querySelectorAll<HTMLElement>('[data-type]')
      .forEach((b) => b.classList.toggle('primary', b.dataset.type === hero.archetype));
    const { strong, weak } = getMatchups(hero.styles);
    const s = hero.baseStats;
    get('vitals').innerHTML = bar('Health', s.maxHp, 195) + bar('Stamina', s.maxSta, 105);
    const own = hero.moves.filter((m) => m.kind !== 'strike' || m.launch).map((m) => m.name);
    get('info').innerHTML = `
      <h3>${hero.archetype.toUpperCase()}</h3>
      <div>${TYPES[hero.archetype]}</div>
      <div>Fights: <b style="color:var(--gold)">${hero.styles.join(' and ')}</b></div>
      <div class="create-vs">
        <div class="create-strong"><b>STRONG AGAINST</b>${strong.join(', ') || 'Nobody special'}</div>
        <div class="create-weak"><b>WEAK TO</b>${weak.join(', ') || 'Nobody special'}</div>
      </div>
      <div class="create-stats">
        ${bar('Striking', s.strike, 32)}${bar('Throwing', s.grapple, 34)}${bar('Toughness', s.def, 21)}${bar('Speed', s.spd, 27)}
      </div>
      <div>His moves: <span style="color:var(--cyan)">${own.join(', ')}</span></div>
    `;
  };
  /** New stats and moves, keeping whatever the player has already chosen. */
  const newType = (type: Archetype) => {
    const { name, appearance: look } = hero;
    hero = shuffleWrestlerTemplate(id, type);
    hero.name = name;
    hero.appearance = { ...look };
    hero.accentColor = look.primaryColor;
    draw();
  };
  const on = (key: string, fn: () => void) =>
    get(key).addEventListener('click', (e) => {
      e.preventDefault();
      sound.playSfx('sfx_menu_move');
      fn();
    });
  const pick = (model: string) => {
    become(model);
    nameEl.value = hero.name;
    draw();
  };
  on('choose', () =>
    openFacePicker(root, pick, get('choose'), choices === PACKED_FIGHTER_POOL ? OPEN_FIGHTER_POOL : choices)
  );
  on('face', () =>
    openFacePicker(root, pick, get('face'), choices === PACKED_FIGHTER_POOL ? OPEN_FIGHTER_POOL : choices)
  );
  on('look', () => pick(randomMan()));
  on('reroll', () => pick(randomMan()));
  on('restable', () => {
    stable = generateRandomStableName();
    stableEl.value = stable;
  });
  root.querySelectorAll<HTMLElement>('[data-type]').forEach((b) =>
    b.addEventListener('click', () => {
      sound.playSfx('sfx_menu_move');
      hero.name = cleanName(nameEl.value, hero.name);
      newType(b.dataset.type as Archetype);
    })
  );
  nameEl.addEventListener('input', () => (hero.name = cleanName(nameEl.value, hero.name)));
  get('start').addEventListener('click', () => {
    hero.name = cleanName(nameEl.value, hero.name);
    WRESTLER_TEMPLATES[id] = hero;
    onStart(hero, cleanName(stableEl.value, stable));
  });

  nameEl.value = hero.name;
  stableEl.value = stable;
  draw();
}
