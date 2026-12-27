// Team colours, outfits and popularity upgrades.
import { CLOSET_UPGRADES, TEAM_COLOR_SCHEMES, TEAM_OUTFITS } from '../../data/roster';
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { renderHubTabsHtml } from './chrome';
import type { UIManager } from '../UIManager';

/** All this screen may touch of the UI manager. */
export type ClosetUI = Pick<UIManager, 'getDojoScene' | 'renderOverworldHUD'>;

export function closetHtml(_ui: ClosetUI): string {
  const d = gameState.data;
  const colorCards = TEAM_COLOR_SCHEMES.map((c) => {
    const owned = d.unlockedColors.includes(c.id);
    const equipped = d.teamColorId === c.id;
    const canAfford = d.cash >= c.cost;
    return `
      <div class="jrpg-card ${equipped ? 'active-card' : ''}" style="border-left:5px solid ${c.accentColor}">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span class="card-title" style="color:${c.accentColor}">${c.name}</span>
          <span style="font-size:15px;color:${equipped ? 'var(--emerald)' : 'var(--muted)'}">${equipped ? 'EQUIPPED' : owned ? 'OWNED' : `$${c.cost}`}</span>
        </div>
        <button class="btn-retro ${equipped ? 'gold' : ''}" data-pick-color="${c.id}" ${!owned && !canAfford ? 'disabled' : ''}>
          ${equipped ? 'ACTIVE SCHEME' : owned ? 'EQUIP COLORS' : `UNLOCK ($${c.cost})`}
        </button>
      </div>
    `;
  }).join('');

  const outfitCards = TEAM_OUTFITS.map((o) => {
    const owned = d.unlockedOutfits.includes(o.id);
    const equipped = d.teamOutfitId === o.id;
    const canAfford = d.cash >= o.cost;
    return `
      <div class="jrpg-card ${equipped ? 'active-card' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span class="card-title">${o.name}</span>
          ${o.popularityBonus > 0 ? `<span class="badge-good">+${o.popularityBonus} POP</span>` : ''}
        </div>
        <div class="card-meta">${o.tagline}</div>
        <button class="btn-retro ${equipped ? 'gold' : ''}" data-pick-outfit="${o.id}" ${!owned && !canAfford ? 'disabled' : ''}>
          ${equipped ? 'EQUIPPED' : owned ? 'WEAR OUTFIT' : `BUY OUTFIT ($${o.cost})`}
        </button>
      </div>
    `;
  }).join('');

  const upgradeCards = CLOSET_UPGRADES.map((u) => {
    const owned = d.purchasedClosetUpgrades.includes(u.id);
    const canAfford = d.cash >= u.cost;
    return `
      <div class="jrpg-card ${owned ? 'active-card' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
          <span class="card-title">${u.name}</span>
          <span class="badge-good">+${u.popularityBonus} POP</span>
        </div>
        <div class="card-meta">${u.description}</div>
        <button class="btn-retro ${owned ? '' : canAfford ? 'primary' : ''}" data-buy-closet="${u.id}" ${owned || !canAfford ? 'disabled' : ''}>
          ${owned ? 'OWNED & ACTIVE ★' : `BUY UPGRADE ($${u.cost})`}
        </button>
      </div>
    `;
  }).join('');

  return `
    <div class="modal-backdrop">
      <div class="jrpg-box modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">TEAM CLOSET & GEAR ($${d.cash})</h2>
          <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
        </div>
        ${renderHubTabsHtml('closet')}
        <div class="hub-body">
          <div class="card-meta" style="color:var(--text)">
            CASH: <strong style="color:var(--gold)">$${d.cash}</strong> &nbsp;|&nbsp; POPULARITY: <strong style="color:var(--cyan)">${d.popularity}</strong> &nbsp;|&nbsp; Customize your stable's gear & buy flashy entrance upgrades!
          </div>
          <div class="modal-title" style="font-size:16px">TEAM COLOR SCHEME (DOJO & RING)</div>
          <div class="card-grid">${colorCards}</div>
          <div class="modal-title" style="font-size:16px;margin-top:4px">STABLE OUTFIT / THEME</div>
          <div class="card-grid">${outfitCards}</div>
          <div class="modal-title" style="font-size:16px;margin-top:4px">ENTRANCE UPGRADES (+POPULARITY)</div>
          <div class="card-grid">${upgradeCards}</div>
        </div>
      </div>
    </div>
  `;
}

export function bindCloset(ui: ClosetUI): void {
  // Closet: Team Colors, Outfits & Popularity Upgrades
  document.querySelectorAll<HTMLButtonElement>('[data-pick-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cid = btn.dataset.pickColor!;
      if (gameState.selectOrBuyTeamColor(cid).ok) {
        sound.playSfx('sfx_timing_perfect');
        ui.getDojoScene()?.refreshPlayerSprite();
        ui.renderOverworldHUD();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-pick-outfit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const oid = btn.dataset.pickOutfit!;
      if (gameState.selectOrBuyTeamOutfit(oid).ok) {
        sound.playSfx('sfx_victory');
        ui.getDojoScene()?.celebrateEffect();
        ui.renderOverworldHUD();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-buy-closet]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.buyCloset!;
      if (gameState.buyClosetUpgrade(uid).ok) {
        sound.playSfx('sfx_victory');
        ui.getDojoScene()?.celebrateEffect();
        ui.renderOverworldHUD();
      }
    });
  });
}
