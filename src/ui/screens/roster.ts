// Your stable, recruiting, and the shop.
import { ALL_WRESTLER_LIST, ITEMS, SHOP_WEAPONS, WEAPON_CATALOG, WRESTLER_TEMPLATES } from '../../data/roster';
import { renderStyleBadgesHtml } from '../../data/styles';
import { getInjuryLabel } from '../../scenes/BattleScene';
import { boutInjury } from '../../systems/injuries';
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { inHospital } from '../../systems/hospital';
import { bindHospital, hospitalRowHtml } from './hospital';
import type { InventoryState } from '../../types';
import { renderHubTabsHtml } from './chrome';
import { promiseBadgesHtml } from './promiseBadges';
import type { UIManager } from '../UIManager';

/** All this screen may touch of the UI manager. */
export type RosterUI = Pick<UIManager, 'closeModal' | 'getDojoScene' | 'modalPayload' | 'renderOverworldHUD'>;

export function rosterHtml(_ui: RosterUI): string {
  const d = gameState.data;
  const maxRoster = d.maxRosterSize || 4;
  const salaryPct = Math.round((d.salaryMultiplier || 1.0) * 100);
  const rosterCards = gameState
    .getAllRoster()
    .map((w, idx) => {
      const tpl = WRESTLER_TEMPLATES[w.id] ?? ALL_WRESTLER_LIST[0];
      const isLocked = gameState.isWrestlerJailed(w.id);
      const laidUp = inHospital(d, w.id);
      const hasBelt = gameState.isWrestlerChampion(w.id);
      const loyaltyColor = w.loyalty >= 75 ? 'var(--emerald)' : w.loyalty < 45 ? 'var(--crimson)' : 'var(--gold)';
      return `
        <div class="jrpg-card ${idx === 0 ? 'active-card' : ''}" style="${isLocked ? 'border-color:var(--crimson)' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="card-title">${idx + 1}. ${tpl.name} (${tpl.heightLabel})${hasBelt ? ' ★BELT' : ''}</span>
            <span style="color:var(--cyan);font-size:16px">${isLocked ? '<span class="badge-danger">IN JAIL</span>' : laidUp ? '<span class="badge-danger">IN HOSPITAL</span>' : `LV ${w.level}`}</span>
          </div>
          <div style="margin:2px 0">${renderStyleBadgesHtml(tpl.styles)}</div>
          <div class="stat-row"><span>HP / STA</span><span>${w.maxHp} / ${w.maxSta}</span></div>
          <div class="stat-row"><span>STR / GRP</span><span>${w.strike} / ${w.grapple}</span></div>
          <div class="stat-row"><span>RECORD / MORALITY</span><span>${w.wins}W-${w.losses}L • F:${w.faceMeter} / H:${w.heelMeter}</span></div>
          <div class="stat-row">
            <span>LOYALTY</span>
            <span style="color:${loyaltyColor}">${w.loyalty}/100 ${w.loyalty < 45 ? '⚠ BETRAYAL RISK' : ''}</span>
          </div>
          ${
            isLocked
              ? `<div class="badge-danger" style="line-height:1.35">LOCKED IN COUNTY JAIL! Visit Jail to Pay Bail or trigger a JAILBREAK RIOT!</div>`
              : ''
          }
          ${laidUp ? hospitalRowHtml(d, w.id) : ''}
          ${promiseBadgesHtml(w.promises, (id) => gameState.isWrestlerJailed(id))}
          ${
            w.neckInjury || (w.injuries && w.injuries.length > 0)
              ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                  <span class="badge-danger">${w.neckInjury ? 'NECK INJURY' : getInjuryLabel(boutInjury(w.injuries)!)}</span>
                  <button class="btn-retro gold hud-btn-sm" data-cure-neck="${w.id}" ${d.inventory.neck_brace > 0 ? '' : 'disabled'}>CURE (KIT x${d.inventory.neck_brace})</button>
                </div>`
              : ''
          }
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">
            <button class="btn-retro gold hud-btn-sm" data-inspect-wrestler="${w.id}">INSPECT / CHEMISTRY</button>
            ${
              idx > 0 && !isLocked && !laidUp
                ? `<button class="btn-retro hud-btn-sm" data-promote-idx="${idx}">MAKE CAPTAIN</button>`
                : idx === 0
                  ? `<span style="font-size:14px;color:var(--gold);align-self:center">★ CAPTAIN</span>`
                  : ''
            }
          </div>
        </div>
      `;
    })
    .join('');

  const arsenalCards =
    d.weapons.length > 0
      ? d.weapons
          .map((ow) => {
            const def = WEAPON_CATALOG[ow.weaponId];
            if (!def) return '';
            const isEq = d.equippedWeaponUid === ow.uid;
            return `
              <div class="jrpg-card ${isEq ? 'active-card' : ''}">
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <span class="card-title" style="color:${def.accentHex}">${def.name}</span>
                  <span style="font-size:14px;color:var(--gold)">USES ${ow.durability}/${ow.maxDurability}</span>
                </div>
                <div class="stat-row"><span>BRUTALITY: <strong>${def.brutality}/10</strong></span><span>SHOCK: <strong>${def.shockValue}/10</strong></span></div>
                <button class="btn-retro hud-btn-sm ${isEq ? 'gold' : ''}" data-equip-weapon="${ow.uid}">${isEq ? '★ EQUIPPED' : 'EQUIP'}</button>
              </div>
            `;
          })
          .join('')
      : `<div class="card-meta">No weapons in your arsenal yet — pick up 1-use weapons off the ground or buy signature Hardcore gear below!</div>`;

  const weaponShopCards = SHOP_WEAPONS.map((w) => {
    const canBuy = d.cash >= w.cost && d.weapons.length < 12;
    return `
      <div class="jrpg-card" style="border-left:4px solid ${w.accentHex}">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span class="card-title" style="color:${w.accentHex}">${w.name}</span>
          <span style="color:var(--gold);font-weight:700">$${w.cost}</span>
        </div>
        <div class="stat-row">
          <span>BRUTALITY: <strong style="color:#ff8a93">${w.brutality}</strong></span>
          <span>SHOCK: <strong style="color:var(--cyan)">${w.shockValue}</strong></span>
          <span>USES: <strong style="color:var(--emerald)">${w.maxDurability}</strong></span>
        </div>
        <div class="card-meta">${w.description}</div>
        <button class="btn-retro ${canBuy ? 'primary' : ''}" data-buy-weapon="${w.id}" ${canBuy ? '' : 'disabled'}>BUY WEAPON ($${w.cost})</button>
      </div>
    `;
  }).join('');

  const shopCards = (Object.keys(ITEMS) as Array<keyof InventoryState>)
    .map((k) => {
      const item = ITEMS[k];
      const owned = d.inventory[k];
      const canBuy = d.cash >= item.cost;
      return `
        <div class="jrpg-card">
          <div style="display:flex;justify-content:space-between">
            <span class="card-title">${item.name}</span>
            <span style="color:var(--emerald)">Owned: ${owned}</span>
          </div>
          <div class="card-meta">${item.description}</div>
          <button class="btn-retro ${canBuy ? 'gold' : ''}" data-buy-item="${k}" ${canBuy ? '' : 'disabled'}>BUY ($${item.cost})</button>
        </div>
      `;
    })
    .join('');

  const rbPct = Math.round((1 - gameState.getRuleBreakerPayoutMultiplier()) * 100);

  return `
    <div class="modal-backdrop">
      <div class="jrpg-box modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">${d.stableName} (${d.rosterIds.length}/${maxRoster}) • $${d.cash}</h2>
          <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
        </div>
        ${renderHubTabsHtml('roster')}
        <div class="hub-body">
          <div class="stat-row" style="font-size:15px;color:var(--cyan)">
            <span>SALARY MULT: <strong style="color:var(--gold)">${salaryPct}%</strong></span>
            <span>GOALS DONE: <strong style="color:var(--emerald)">${d.goalsCompleted ?? 0}</strong></span>
          </div>
          ${
            d.ruleBreakerLevel > 0
              ? `<div class="jrpg-card" style="border-color:var(--crimson)">
                  <div class="card-title" style="color:var(--crimson)">RULE BREAKER: LV ${d.ruleBreakerLevel} (${d.cheatCount} Cheats)</div>
                  <div class="card-meta">Cheats are easier, BUT match cash payouts drop by <strong>-${rbPct}%</strong> and fans boo!</div>
                </div>`
              : ''
          }
          <div class="card-grid">${rosterCards}</div>
          <div class="modal-title" style="font-size:16px;margin-top:4px">YOUR WEAPON ARSENAL (${d.weapons.length}/12)</div>
          <div class="card-grid">${arsenalCards}</div>
          <div class="modal-title" style="font-size:16px;margin-top:4px">HARDCORE WEAPONS SHOP</div>
          <div class="card-grid">${weaponShopCards}</div>
          <div class="jrpg-card active-card">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
              <div>
                <div class="card-title">SECURITY / BODYGUARDS (${d.protectionMatches} matches)</div>
                <div class="card-meta">Blocks mid-match ambushes & lets you escape roving brawls free.</div>
              </div>
              <button id="btn-hire-security" class="btn-retro gold" ${d.cash >= 75 ? '' : 'disabled'}>HIRE ($75 / 3 MATCHES)</button>
            </div>
          </div>
          <div class="modal-title" style="font-size:16px;margin-top:4px">DOJO SUPPLY SHOP</div>
          <div class="card-grid">${shopCards}</div>
        </div>
      </div>
    </div>
  `;
}

export function bindRoster(ui: RosterUI): void {
  // Recruit
  document.getElementById('btn-recruit-npc')?.addEventListener('click', () => {
    const npcId = ui.modalPayload.npcId!;
    if (gameState.recruitWrestler(npcId)) {
      sound.playSfx('sfx_victory');
      ui.getDojoScene()?.rebuildDojoScouts();
      ui.getDojoScene()?.celebrateEffect();
      ui.closeModal();
    }
  });

  // Roster & Shop
  document.querySelectorAll<HTMLButtonElement>('[data-promote-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.promoteIdx);
      gameState.swapRosterOrder(0, idx);
      ui.getDojoScene()?.refreshPlayerSprite();
      sound.playSfx('sfx_menu_confirm');
      ui.renderOverworldHUD();
    });
  });

  bindHospital(ui);

  document.querySelectorAll<HTMLButtonElement>('[data-cure-neck]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.cureNeck!;
      if (gameState.clearNeckInjury(id)) {
        sound.playSfx('sfx_timing_perfect');
        ui.renderOverworldHUD();
      }
    });
  });

  document.getElementById('btn-hire-security')?.addEventListener('click', () => {
    if (gameState.hireProtection().ok) {
      sound.playSfx('sfx_timing_perfect');
      ui.renderOverworldHUD();
    }
  });

  document.querySelectorAll<HTMLButtonElement>('[data-buy-item]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.buyItem as keyof InventoryState;
      if (gameState.buyItem(k)) {
        sound.playSfx('sfx_train');
        ui.renderOverworldHUD();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-buy-weapon]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const wid = btn.dataset.buyWeapon!;
      if (gameState.buyWeapon(wid).ok) {
        sound.playSfx('sfx_train');
        ui.renderOverworldHUD();
      }
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-equip-weapon]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.equipWeapon!;
      gameState.equipWeapon(uid);
      sound.playSfx('sfx_menu_confirm');
      ui.renderOverworldHUD();
    });
  });
}
