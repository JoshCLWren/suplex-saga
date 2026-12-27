// The frame every modal shares: its close button and the hub tabs.
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import type { UIManager } from '../UIManager';

/** All this screen may touch of the UI manager. */
export type ChromeUI = Pick<UIManager, 'activeModal' | 'closeModal' | 'openModal'>;

export function bindChrome(ui: ChromeUI): void {
  document.getElementById('btn-close-modal')?.addEventListener('click', () => {
    sound.playSfx('sfx_menu_move');
    ui.closeModal();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-hub-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.hubTab as
        | 'roster'
        | 'goals'
        | 'rankings'
        | 'managers'
        | 'closet'
        | 'styles';
      if (!tab || tab === ui.activeModal) return;
      sound.playSfx('sfx_menu_move');
      if (tab === 'goals') gameState.ensureGoalOffer();
      ui.openModal(tab);
    });
  });
}

export function renderHubTabsHtml(
  active: 'roster' | 'goals' | 'rankings' | 'managers' | 'closet' | 'styles'
): string {
  const tabs: Array<{
    id: 'roster' | 'goals' | 'rankings' | 'managers' | 'closet' | 'styles';
    label: string;
  }> = [
    { id: 'roster', label: 'STABLE & SHOP' },
    { id: 'goals', label: 'GOALS' },
    { id: 'rankings', label: 'RANKINGS' },
    { id: 'managers', label: 'MANAGERS' },
    { id: 'closet', label: 'CLOSET' },
    { id: 'styles', label: '12 STYLES' },
  ];
  return `
    <div class="hub-tabs" role="tablist">
      ${tabs
        .map(
          (t) =>
            `<button class="hub-tab ${active === t.id ? 'active' : ''}" data-hub-tab="${t.id}" role="tab" aria-selected="${active === t.id ? 'true' : 'false'}">${t.label}</button>`
        )
        .join('')}
    </div>
  `;
}
