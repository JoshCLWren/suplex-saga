// Choosing between the two goals on offer.
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { renderHubTabsHtml } from './chrome';
import type { UIManager } from '../UIManager';

/** All this screen may touch of the UI manager. */
export type GoalsUI = Pick<UIManager, 'renderOverworldHUD'>;

export function goalsHtml(_ui: GoalsUI): string {
  const offer = gameState.ensureGoalOffer();
  const d = gameState.data;
  const moral = gameState.getMoralityInfo();
  const renderGoalCard = (opt: typeof offer.good, isGood: boolean) => {
    const picked = offer.chosenAlignment === opt.alignment;
    const borderCol = isGood ? 'var(--emerald)' : 'var(--crimson)';
    return `
      <div class="jrpg-card ${picked ? 'active-card' : ''}" style="border-color:${borderCol}">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span class="card-title" style="color:${isGood ? 'var(--emerald)' : '#ff8a93'}">${isGood ? '★ FACE GOAL' : '☠ HEEL GOAL'}</span>
          <span style="font-size:14px;color:var(--gold)">${opt.progress}/${opt.target}</span>
        </div>
        <div style="font-weight:700;font-size:16px;color:#fff">${opt.title}</div>
        <div class="card-meta">${opt.description}</div>
        <div style="font-size:14px;color:var(--cyan)">REWARD: <strong style="color:var(--gold)">${opt.rewardLabel}</strong></div>
        <div style="font-size:14px;color:${isGood ? '#a7f3d0' : '#ffb8c0'}">${isGood ? `+${opt.faceDelta} FACE METER` : `+${opt.heelDelta} HEEL METER`}</div>
        <button class="btn-retro ${picked ? 'gold' : isGood ? '' : 'primary'}" data-choose-goal="${opt.alignment}">
          ${picked ? '✓ ACTIVE FOCUS' : `FOCUS THIS GOAL`}
        </button>
      </div>
    `;
  };

  return `
    <div class="modal-backdrop">
      <div class="jrpg-box modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">DUAL-CHOICE CAREER GOALS</h2>
          <div style="display:flex;gap:6px">
            <button id="btn-reroll-goals" class="btn-retro hud-btn-sm">NEW PAIR</button>
            <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
          </div>
        </div>
        ${renderHubTabsHtml('goals')}
        <div class="hub-body">
          <div class="jrpg-card" style="padding:10px 12px">
            <div class="stat-row">
              <span>FACE: <strong style="color:#2ed573">${moral.face}/100</strong></span>
              <span>HEEL: <strong style="color:#ff4757">${moral.heel}/100</strong></span>
              <span>STYLE: <strong style="color:${moral.color}">${moral.label}</strong></span>
            </div>
            <div class="stat-row" style="margin-top:4px;color:var(--muted)">
              <span>MAX CREW: <strong style="color:var(--gold)">${d.maxRosterSize || 4}</strong></span>
              <span>SALARY: <strong style="color:var(--gold)">${Math.round((d.salaryMultiplier || 1) * 100)}%</strong></span>
              <span>DONE: <strong style="color:var(--emerald)">${d.goalsCompleted || 0}</strong></span>
            </div>
          </div>
          <div class="card-grid">
            ${renderGoalCard(offer.good, true)}
            ${offer.bad ? renderGoalCard(offer.bad, false) : ''}
          </div>
        </div>
      </div>
    </div>
  `;
}

export function bindGoals(ui: GoalsUI): void {
  // Dual-Choice Goals
  document.querySelectorAll<HTMLButtonElement>('[data-choose-goal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const align = btn.dataset.chooseGoal as 'good' | 'bad';
      gameState.chooseGoal(align);
      sound.playSfx('sfx_menu_confirm');
      ui.renderOverworldHUD();
    });
  });

  document.getElementById('btn-reroll-goals')?.addEventListener('click', () => {
    gameState.ensureGoalOffer(true);
    sound.playSfx('sfx_menu_move');
    ui.renderOverworldHUD();
  });
}
