// Stable rankings and the wrestler inspector.
import { MANAGERS, WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { renderChampionshipsBoardHtml, renderWrestlerInspectorHtml } from '../wrestlerInspector';
import { renderHubTabsHtml } from './chrome';
import type { UIManager } from '../UIManager';

/** All this screen may touch of the UI manager. */
export type RankingsUI = Pick<UIManager, 'inspectedStableId' | 'modalPayload' | 'openModal' | 'renderOverworldHUD'>;

export function rankingsHtml(ui: RankingsUI): string {
  const rankings = gameState.getRankings();
  if (!ui.inspectedStableId || !rankings.some((r) => r.id === ui.inspectedStableId)) {
    const defaultEntry =
      rankings.find((r) => r.isPlayer && r.managerId) ?? rankings.find((r) => Boolean(r.managerId)) ?? rankings[0];
    ui.inspectedStableId = defaultEntry?.id ?? null;
  }

  const inspected = rankings.find((r) => r.id === ui.inspectedStableId) ?? rankings[0];
  const inspectedMgr = inspected?.managerId ? (MANAGERS.find((m) => m.id === inspected.managerId) ?? null) : null;
  const isPlayerUsingInspectedMgr = Boolean(inspectedMgr) && gameState.data.activeManagerId === inspectedMgr?.id;

  const inspectorPills = rankings
    .map((r) => {
      const hasMgr = Boolean(r.managerId);
      return `<button class="inspect-pill ${r.id === inspected?.id ? 'active' : ''}" data-inspect-stable="${r.id}">#${r.rank} ${r.name}${hasMgr ? ' ★' : ''}</button>`;
    })
    .join('');

  const inspectorHtml = inspected
    ? `
      <div class="mgr-inspector">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
          <div>
            <div style="font-size:14px;color:#e5b8ff;letter-spacing:0.8px;font-weight:700">MANAGER BUFFS & DRAWBACKS INSPECTOR</div>
            <div style="font-size:16px;font-weight:700;color:${inspected.accentColor}">
              #${inspected.rank} ${inspected.name}${inspected.isPlayer ? ' (YOUR STABLE)' : ''} —
              ${
                inspectedMgr
                  ? `<span style="color:${inspectedMgr.accentColor}">${inspectedMgr.name}</span> <span style="font-size:15px;color:var(--muted)">(${inspectedMgr.title})</span>`
                  : `<span style="color:var(--muted)">No Ringside Manager (Riding Solo)</span>`
              }
            </div>
          </div>
          ${
            inspectedMgr
              ? isPlayerUsingInspectedMgr
                ? `<span class="badge-good">ACTIVE ON YOUR STABLE</span>`
                : `<button id="btn-jump-managers-inline" class="btn-retro hud-btn-sm" style="border-color:#da77f2;color:#f3d9fa">HIRE IN LOUNGE ($${inspectedMgr.hireCost})</button>`
              : inspected.isPlayer
                ? `<button id="btn-jump-managers-inline" class="btn-retro gold hud-btn-sm">HIRE A MANAGER</button>`
                : ''
          }
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">${inspectorPills}</div>
        ${
          inspectedMgr
            ? `<div class="inspector-grid">
                <div class="inspector-buff">
                  <div style="font-weight:700;color:var(--emerald);margin-bottom:4px">▲ EXACT BUFFS</div>
                  <div>${inspectedMgr.bonusText}</div>
                </div>
                <div class="inspector-drawback">
                  <div style="font-weight:700;color:#ff8a93;margin-bottom:4px">▼ EXACT DRAWBACKS</div>
                  <div>${inspectedMgr.drawbackText}</div>
                </div>
              </div>`
            : `<div class="card-meta" style="color:#dce7ff">
                <strong>${inspected.name}</strong> currently competes without a ringside manager (no manager buffs or drawbacks active). Select any stable marked with <strong>★</strong> above to inspect their Manager's exact buffs and drawbacks!
              </div>`
        }
      </div>
    `
    : '';

  const rows = rankings
    .map((r) => {
      const mgr = r.managerId ? MANAGERS.find((m) => m.id === r.managerId) : null;
      const isSel = r.id === inspected?.id;
      return `
      <tr class="${r.isPlayer ? 'rank-row-player' : ''}" style="${isSel ? 'outline:2px solid #da77f2' : ''}">
        <td>#${r.rank}</td>
        <td style="color:${r.accentColor};font-weight:700">${r.name}${r.isPlayer ? ' (YOU)' : ''}</td>
        <td>${r.wins}W-${r.losses}L</td>
        <td>${r.rankPoints}</td>
        <td>
          <button class="inspect-pill ${isSel ? 'active' : ''}" data-inspect-stable="${r.id}" title="Inspect ${r.name}'s Manager buffs & drawbacks">
            ${mgr ? `${mgr.name.split(' ').slice(-1)[0]} 🔍` : 'None'}
          </button>
        </td>
        <td>${r.titlesHeld.length > 0 ? r.titlesHeld.map((t) => t.toUpperCase()).join(', ') : '—'}</td>
      </tr>
    `;
    })
    .join('');

  const stableRosterCards = rankings
    .map((r) => {
      const mgr = r.managerId ? MANAGERS.find((m) => m.id === r.managerId) : null;
      const isSel = r.id === inspected?.id;
      const membersHtml = r.memberIds
        .map((mid, idx) => {
          const tpl = WRESTLER_TEMPLATES[mid];
          if (!tpl) return '';
          return `<div style="font-size:14px;color:#dce7ff;display:flex;justify-content:space-between;gap:6px;padding:2px 0;border-bottom:1px solid rgba(255,255,255,0.06)">
            <span>${idx === 0 ? '★ ' : '• '}<strong>${tpl.name}</strong> (${tpl.heightLabel})</span>
            <span style="color:var(--muted)">${tpl.archetype}</span>
          </div>`;
        })
        .join('');
      return `
        <div class="jrpg-card ${r.isPlayer || isSel ? 'active-card' : ''}" style="border-left:4px solid ${r.accentColor}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <span class="card-title" style="color:${r.accentColor}">#${r.rank} ${r.name}${r.isPlayer ? ' (YOU)' : ''}</span>
            <span style="font-size:14px;color:var(--cyan)">${r.wins}W-${r.losses}L</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;font-size:14px;color:#f3d9fa">
            <span><strong>MANAGER:</strong> ${mgr ? `${mgr.name} (${mgr.title})` : '<span style="color:var(--muted)">None</span>'}</span>
            <button class="inspect-pill ${isSel ? 'active' : ''}" data-inspect-stable="${r.id}">INSPECT MGR</button>
          </div>
          <div style="margin-top:2px">${membersHtml}</div>
        </div>
      `;
    })
    .join('');

  const newsItems = gameState.data.recentNews
    .map(
      (n) =>
        `<div style="font-size:15px;color:#d6e6ff;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.08)">• ${n}</div>`
    )
    .join('');

  return `
    <div class="modal-backdrop">
      <div class="jrpg-box modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">RANKINGS & STABLES</h2>
          <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
        </div>
        ${renderHubTabsHtml('rankings')}
        <div class="hub-body">
          <div class="modal-title" style="font-size:16px;margin-bottom:4px">PHYSICAL CHAMPIONSHIPS</div>
          ${renderChampionshipsBoardHtml()}
          ${inspectorHtml}
          <div class="table-scroll">
            <table class="rank-table">
              <thead><tr><th>RK</th><th>STABLE</th><th>REC</th><th>PTS</th><th>MANAGER</th><th>TITLES</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
          <div class="modal-title" style="font-size:16px;margin-top:4px">ALL STABLES — ROSTERS & MANAGERS</div>
          <div class="card-grid">${stableRosterCards}</div>
          <div class="jrpg-card">
            <div class="card-title">OVERWORLD FEED</div>
            ${newsItems}
          </div>
        </div>
      </div>
    </div>
  `;
}

export function inspectorHtml(ui: RankingsUI): string {
  if (!ui.modalPayload.inspectWrestlerId) return '';
  const targetId = ui.modalPayload.inspectWrestlerId;
  return `
    <div class="modal-backdrop">
      <div class="jrpg-box modal-panel" style="max-width:640px">
        <div class="modal-header">
          <h2 class="modal-title">WRESTLER INSPECTOR</h2>
          <div style="display:flex;gap:6px">
            <button id="btn-inspector-back" class="btn-retro hud-btn-sm">BACK</button>
            <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
          </div>
        </div>
        ${renderWrestlerInspectorHtml(targetId)}
      </div>
    </div>
  `;
}

export function bindRankings(ui: RankingsUI): void {
  document.querySelectorAll<HTMLButtonElement>('[data-inspect-stable]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.inspectedStableId = btn.dataset.inspectStable ?? null;
      sound.playSfx('sfx_menu_move');
      ui.renderOverworldHUD();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-inspect-wrestler]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const wid = btn.dataset.inspectWrestler!;
      sound.playSfx('sfx_menu_confirm');
      ui.openModal('inspector', { inspectWrestlerId: wid });
    });
  });

  document.getElementById('btn-inspector-back')?.addEventListener('click', () => {
    sound.playSfx('sfx_menu_move');
    ui.openModal('roster');
  });
}
