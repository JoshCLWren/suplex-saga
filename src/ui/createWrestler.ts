import {
  ALL_WRESTLER_LIST,
  generateRandomStableName,
  randomizeWrestlerLook,
  randomWrestlerName,
  shuffleWrestlerTemplate,
  WRESTLER_TEMPLATES,
} from '../data/roster';
import { getMatchups } from '../data/styles';
import { sound } from '../systems/audio';
import { renderWrestlerPreviewCanvas } from '../systems/characterRenderer';
import type { Archetype, WrestlerTemplate } from '../types';
import { openLookEditor, partAtHeight, type LookEditor } from './lookEditor';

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
  const name = raw.replace(/<[^>]*>?|[>&"`]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
  return name || fallback;
}

/** The new-game screen: a random wrestler the player can reshape, rename and give a type. */
export function openCreateWrestler(root: HTMLElement, onStart: (hero: WrestlerTemplate, stableName: string) => void): void {
  const id = ALL_WRESTLER_LIST[0].id;
  let hero = shuffleWrestlerTemplate(id, 'All-Rounder');
  let stable = generateRandomStableName();

  root.innerHTML = `
    <div class="create" role="dialog" aria-label="Create your wrestler">
      <div class="create-stage">
        <canvas width="640" height="940" title="Tap to change one part"></canvas>
        <div class="create-stage-btns">
          <button class="btn-retro hud-btn-sm primary" data-c="look">RANDOM LOOK</button>
          <button class="btn-retro hud-btn-sm" data-c="edit">CHANGE PARTS</button>
        </div>
      </div>
      <div class="jrpg-box create-side">
        <div class="create-names">
        <label class="create-field"><span>NAME</span><input data-c="name" aria-label="Wrestler name" maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false" /><button class="btn-retro" data-c="reroll" aria-label="Whole new random wrestler">🎲</button></label>
        <label class="create-field"><span>STABLE</span><input data-c="stable" aria-label="Stable name" maxlength="${NAME_MAX}" autocomplete="off" spellcheck="false" /><button class="btn-retro" data-c="restable" aria-label="Random stable name">🎲</button></label>
        </div>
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
  const get = <T extends HTMLElement>(key: string) => root.querySelector<T>(`[data-c="${key}"]`)!;
  const nameEl = get<HTMLInputElement>('name');
  const stableEl = get<HTMLInputElement>('stable');
  const canvas = root.querySelector('canvas')!;

  const bar = (label: string, value: number, max: number) =>
    `<div>${label}<i style="--v:${Math.round(Math.min(1, value / max) * 100)}%"></i></div>`;

  const draw = () => {
    renderWrestlerPreviewCanvas(canvas, hero.appearance);
    get('look').closest<HTMLElement>('.create-stage')!.style.background =
      `radial-gradient(circle at 50% 45%, ${hero.accentColor}66 0%, #080e26 78%)`;
    root.querySelectorAll<HTMLElement>('[data-type]').forEach((b) => b.classList.toggle('primary', b.dataset.type === hero.archetype));
    const { strong, weak } = getMatchups(hero.styles);
    const s = hero.baseStats;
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
        ${bar('Health', s.maxHp, 195)}${bar('Stamina', s.maxSta, 105)}${bar('Striking', s.strike, 32)}${bar('Throwing', s.grapple, 34)}${bar('Toughness', s.def, 21)}${bar('Speed', s.spd, 27)}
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
  const on = (key: string, fn: () => void) => get(key).addEventListener('click', (e) => {
    e.preventDefault();
    sound.playSfx('sfx_menu_move');
    fn();
  });
  const side = root.querySelector<HTMLElement>('.create-side')!;
  let editor: LookEditor | null = null;
  const editParts = () => {
    hero.name = cleanName(nameEl.value, hero.name);
    editor ??= openLookEditor(
      side,
      hero,
      (updated) => {
        hero = updated;
        draw();
      },
      () => (editor = null)
    );
    return editor;
  };

  on('look', () => {
    // A whole new look is a new starting point, so the part buttons start again from it
    editor?.close();
    hero = randomizeWrestlerLook(id) ?? hero;
    draw();
  });
  on('edit', editParts);
  // Tapping him changes the part under the finger
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const drawn = Math.min(rect.height, (rect.width * canvas.height) / canvas.width);
    const y = (e.clientY - rect.top - (rect.height - drawn) / 2) / drawn;
    // His crown sits about 9% below the canvas top and his soles 2% above the bottom
    const figureY = (y - 0.09) / 0.89;
    if (figureY > -0.1 && figureY < 1.02) editParts().swap(partAtHeight(figureY));
  });
  on('reroll', () => {
    hero.name = randomWrestlerName();
    nameEl.value = hero.name;
  });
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
