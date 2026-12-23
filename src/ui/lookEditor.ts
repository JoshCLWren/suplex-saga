import { customizeWrestlerPart, randomizeWrestlerLook } from '../data/roster';
import { sound } from '../systems/audio';
import { renderWrestlerPreviewCanvas } from '../systems/characterRenderer';
import type { AppearancePart, WrestlerTemplate } from '../types';

const PARTS: ReadonlyArray<readonly [part: AppearancePart, label: string]> = [
  ['build', 'BODY'],
  ['hair', 'HAIR'],
  ['hairColor', 'HAIR COLOR'],
  ['facialHair', 'MUSTACHE & BEARD'],
  ['face', 'FACE'],
  ['headgear', 'HEADGEAR'],
  ['skin', 'SKIN'],
  ['gear', 'GEAR COLOR'],
  ['legs', 'TIGHTS / TRUNKS'],
  ['trim', 'WRIST TAPE'],
  ['boots', 'BOOTS'],
];

/** Which feature a tap lands on, as a fraction of the standing figure's height from the top. */
export function partAtHeight(y: number): AppearancePart {
  if (y < 0.1) return 'hair';
  if (y < 0.165) return 'face';
  if (y < 0.24) return 'facialHair';
  if (y < 0.46) return 'skin';
  if (y < 0.58) return 'gear';
  if (y < 0.78) return 'legs';
  return 'boots';
}

let closeOpen: (() => void) | null = null;

export function openLookEditor(
  template: WrestlerTemplate,
  onChange: (updated: WrestlerTemplate) => void
): void {
  closeOpen?.();
  const original = { ...template.appearance };
  let current = template;

  const overlay = document.createElement('div');
  overlay.className = 'look-editor';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Edit look');
  overlay.innerHTML = `
    <div class="jrpg-box look-editor-panel">
      <div class="look-editor-stage"><canvas width="640" height="940"></canvas></div>
      <div class="look-editor-side">
        <div class="card-title" data-look-name style="font-size:16px"></div>
        <div data-look-status role="status" style="font-size:13px;color:var(--cyan);min-height:18px">Tap a body part or a button to change just that.</div>
        <div class="look-editor-parts">
          ${PARTS.map(([part, label]) => `<button class="btn-retro hud-btn-sm" data-look-part="${part}">${label}</button>`).join('')}
        </div>
        <button class="btn-retro primary" data-look-random style="min-height:46px">RANDOMIZE</button>
        <div class="look-editor-actions">
          <button class="btn-retro hud-btn-sm" data-look-undo style="min-height:42px">START OVER</button>
          <button class="btn-retro primary hud-btn-sm" data-look-done style="min-height:42px">DONE</button>
        </div>
      </div>
    </div>
  `;
  const find = <T extends HTMLElement>(sel: string) => overlay.querySelector<T>(sel)!;
  const canvas = find<HTMLCanvasElement>('canvas');
  const status = find('[data-look-status]');
  find('[data-look-name]').textContent = template.name.toUpperCase();

  const show = (updated: WrestlerTemplate, message: string) => {
    current = updated;
    status.textContent = message;
    renderWrestlerPreviewCanvas(canvas, updated.appearance);
    find('.look-editor-stage').style.background =
      `radial-gradient(circle at 50% 45%, ${updated.accentColor}55 0%, rgba(8, 14, 38, 0.95) 75%)`;
  };
  const swap = (part: AppearancePart) => {
    const res = customizeWrestlerPart(current.id, part);
    if (!res) return;
    sound.playSfx('sfx_menu_move');
    show(res.template, res.label);
    onChange(res.template);
  };
  const close = () => {
    overlay.remove();
    window.removeEventListener('keydown', onKey, true);
    closeOpen = null;
  };
  const onKey = (e: KeyboardEvent) => {
    // The create screen behind also listens for keys; nothing should reach it while this is open.
    e.stopImmediatePropagation();
    if (e.code === 'Escape') close();
  };

  overlay.querySelectorAll<HTMLElement>('[data-look-part]').forEach((btn) => {
    btn.addEventListener('click', () => swap(btn.dataset.lookPart as AppearancePart));
  });
  find('.look-editor-stage').addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const drawn = Math.min(rect.height, (rect.width * canvas.height) / canvas.width);
    const y = (e.clientY - rect.top - (rect.height - drawn) / 2) / drawn;
    // The figure's crown sits about 9% below the canvas top and his soles 2% above the bottom.
    const figureY = (y - 0.09) / 0.89;
    if (figureY > -0.1 && figureY < 1.02) swap(partAtHeight(figureY));
  });
  find('[data-look-random]').addEventListener('click', () => {
    const updated = randomizeWrestlerLook(current.id);
    if (!updated) return;
    sound.playSfx('sfx_train');
    show(updated, 'Whole new look. Name and stats are unchanged.');
    onChange(updated);
  });
  find('[data-look-undo]').addEventListener('click', () => {
    current.appearance = { ...original };
    current.accentColor = original.primaryColor;
    show(current, 'Back to the look you started with.');
    onChange(current);
  });
  find('[data-look-done]').addEventListener('click', close);

  window.addEventListener('keydown', onKey, true);
  closeOpen = close;
  document.body.append(overlay);
  show(template, status.textContent ?? '');
  find<HTMLButtonElement>('[data-look-random]').focus();
}
