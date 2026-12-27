// The chart of wrestling styles.
import { ALL_WRESTLING_STYLES, getStyleMatchups, renderStyleBadgesHtml, STYLE_COLORS } from '../../data/styles';
import { renderHubTabsHtml } from './chrome';

export function stylesHtml(): string {
  const styleCards = ALL_WRESTLING_STYLES.map((s) => {
    const col = STYLE_COLORS[s];
    const m = getStyleMatchups(s);
    return `
      <div class="jrpg-card" style="border-left:4px solid ${col.border}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
          <span class="card-title" style="color:${col.text}">${s.toUpperCase()}</span>
          ${renderStyleBadgesHtml([s])}
        </div>
        <div style="font-size:14px;color:var(--emerald)"><strong>Hurts double:</strong> ${m.strong.length > 0 ? m.strong.join(', ') : 'None'}</div>
        <div style="font-size:14px;color:#ffa94d"><strong>Hurts half:</strong> ${m.weak.length > 0 ? m.weak.join(', ') : 'None'}</div>
        ${m.immune.length > 0 ? `<div style="font-size:14px;color:#94a3b8"><strong>No effect on:</strong> ${m.immune.join(', ')}</div>` : ''}
      </div>
    `;
  }).join('');

  return `
    <div class="modal-backdrop">
      <div class="jrpg-box modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">12-STYLE TYPE CHART</h2>
          <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
        </div>
        ${renderHubTabsHtml('styles')}
        <div class="hub-body">
          <div class="card-meta" style="color:var(--text)">
            Dual-style wrestlers stack multipliers (up to <strong style="color:var(--gold)">4x Quad Effective</strong> or <strong style="color:#94a3b8">0x Immune</strong>)!
          </div>
          <div class="style-chart-grid">${styleCards}</div>
        </div>
      </div>
    </div>
  `;
}
