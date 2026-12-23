import { customizeWrestlerPart, randomizeWrestlerLook } from '../data/roster';
import { sound } from '../systems/audio';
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

export interface LookEditor {
  swap(part: AppearancePart): void;
  close(): void;
}

/**
 * The part buttons, shown in place of `side`'s contents. The caller's picture of the wrestler stays on screen and
 * is redrawn through `onChange`.
 */
export function openLookEditor(
  side: HTMLElement,
  template: WrestlerTemplate,
  onChange: (updated: WrestlerTemplate) => void,
  onClose: () => void
): LookEditor {
  const original = { ...template.appearance };
  let current = template;

  const panel = document.createElement('div');
  panel.className = 'look-editor';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', 'Edit look');
  panel.innerHTML = `
    <div data-look-status role="status">Tap a part of him, or a button, to change just that.</div>
    <div class="look-editor-parts">
      ${PARTS.map(([part, label]) => `<button class="btn-retro hud-btn-sm" data-look-part="${part}">${label}</button>`).join('')}
    </div>
    <div class="look-editor-actions">
      <button class="btn-retro hud-btn-sm" data-look-undo>START OVER</button>
      <button class="btn-retro primary hud-btn-sm" data-look-done>DONE</button>
    </div>
  `;
  const status = panel.querySelector<HTMLElement>('[data-look-status]')!;
  const show = (updated: WrestlerTemplate, message: string) => {
    current = updated;
    status.textContent = message;
    onChange(updated);
  };
  const swap = (part: AppearancePart) => {
    const res = customizeWrestlerPart(current.id, part);
    if (!res) return;
    sound.playSfx('sfx_menu_move');
    show(res.template, res.label);
  };
  const close = () => {
    panel.remove();
    side.classList.remove('editing');
    window.removeEventListener('keydown', onKey);
    onClose();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.code === 'Escape') close();
  };

  panel.querySelectorAll<HTMLElement>('[data-look-part]').forEach((btn) => {
    btn.addEventListener('click', () => swap(btn.dataset.lookPart as AppearancePart));
  });
  panel.querySelector('[data-look-undo]')!.addEventListener('click', () => {
    current.appearance = { ...original };
    current.accentColor = original.primaryColor;
    show(current, 'Back to the look you started with.');
  });
  panel.querySelector('[data-look-done]')!.addEventListener('click', close);

  window.addEventListener('keydown', onKey);
  side.classList.add('editing');
  side.append(panel);
  return { swap, close };
}
