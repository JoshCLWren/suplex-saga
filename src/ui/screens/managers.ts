// Hiring, switching and firing managers.
import { managerFaceHtml } from '../managerFace';
import { MANAGERS } from '../../data/roster';
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { renderHubTabsHtml } from './chrome';
import type { UIManager } from '../UIManager';

/** All this screen may touch of the UI manager. */
export type ManagersUI = Pick<UIManager, 'openModal' | 'renderOverworldHUD'>;

export function managersHtml(_ui: ManagersUI): string {
  const d = gameState.data;
  const managerCards = MANAGERS.map((m) => {
    const hired = d.hiredManagerIds.includes(m.id);
    const active = d.activeManagerId === m.id;
    const canAfford = d.cash >= m.hireCost;
    return `
      <div class="jrpg-card ${active ? 'active-card' : ''}" style="border-left:4px solid ${m.accentColor}">
        <div style="display:flex;gap:10px;align-items:flex-start">
          ${managerFaceHtml(m.id, m.name, active ? 'shout' : hired ? 'offer' : 'stand')}
          <div style="min-width:0">
            <div class="card-title" style="color:${m.accentColor}">${m.name}</div>
            <div style="font-size:15px;color:var(--muted)">${m.title}</div>
            <div style="font-size:16px;margin-top:6px;background:#fff;color:#0b1230;border-radius:10px;padding:6px 10px;font-weight:700">${active ? m.hiredLine : m.pitch}</div>
          </div>
        </div>
        <div style="font-size:15px;color:var(--emerald)"><strong>BONUS:</strong> ${m.bonusText}</div>
        <div style="font-size:15px;color:#ff8a93"><strong>DRAWBACK:</strong> ${m.drawbackText}</div>
        ${
          active
            ? `<button class="btn-retro" data-set-manager="none">FIRE / RIDE SOLO</button>`
            : `<button class="btn-retro ${hired ? 'gold' : 'primary'}" data-set-manager="${m.id}" ${!hired && !canAfford ? 'disabled' : ''}>
                ${hired ? 'ACTIVATE MANAGER' : `HIRE MANAGER ($${m.hireCost})`}
              </button>`
        }
      </div>
    `;
  }).join('');

  return `
    <div class="modal-backdrop">
      <div class="jrpg-box modal-panel">
        <div class="modal-header">
          <h2 class="modal-title" style="color:#f3d9fa">MANAGERS LOUNGE ($${d.cash})</h2>
          <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
        </div>
        ${renderHubTabsHtml('managers')}
        <div class="hub-body">
          <div class="card-meta" style="color:var(--text)">
            Hire a Ringside Manager for massive gameplay perks — each comes with a strategic drawback!
          </div>
          <div class="card-grid">${managerCards}</div>
        </div>
      </div>
    </div>
  `;
}

export function bindManagers(ui: ManagersUI): void {
  document.getElementById('btn-jump-managers')?.addEventListener('click', () => {
    sound.playSfx('sfx_menu_confirm');
    ui.openModal('managers');
  });

  document.getElementById('btn-jump-managers-inline')?.addEventListener('click', () => {
    sound.playSfx('sfx_menu_confirm');
    ui.openModal('managers');
  });

  // Managers (Hire / Activate / Fire)
  document.querySelectorAll<HTMLButtonElement>('[data-set-manager]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mid = btn.dataset.setManager!;
      const res = gameState.hireOrActivateManager(mid === 'none' ? null : mid);
      if (res.ok) {
        sound.playSfx('sfx_menu_confirm');
        ui.renderOverworldHUD();
      }
    });
  });
}
