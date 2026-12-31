// The map screen: status, news, what is next, and whichever modal is open over it.
import { fightsAllowed } from '../../systems/brawl';
import { sound } from '../../systems/audio';
import { audioToggleUi } from '../../systems/audioPolicy';
import { startTalking } from '../talk';
import { gameState } from '../../systems/gameState';
import type { OverworldRoomId } from '../../types';
import { bindCityItemButton, cityItemButtonHtml } from './cityItemButton';
import { formatSentenceClock } from './jail';
import { renderActiveModalHtml, bindModalEvents, type ModalsUI } from './modals';
import type { UIManager } from '../UIManager';

/** The map screen's own needs, plus those of whichever modal it draws over the map. */
export type OverworldHudUI = Pick<
  UIManager,
  | 'activeModal'
  | 'getDojoScene'
  | 'lastHudHtml'
  | 'newsShownUntil'
  | 'openModal'
  | 'proximityTarget'
  | 'renderOverworldHUD'
  | 'root'
  | 'talkTarget'
  | 'tryOpenPendingDoubleCross'
> &
  ModalsUI;

export function renderOverworldHUD(ui: OverworldHudUI): void {
  if (gameState.screen !== 'playing') return;

  if (ui.activeModal === 'none' && ui.tryOpenPendingDoubleCross()) {
    return;
  }

  if (ui.activeModal !== 'none') {
    ui.root.innerHTML = renderActiveModalHtml(ui);
    startTalking(ui.root);
    bindModalEvents(ui);
    return;
  }

  const d = gameState.data;
  const audio = audioToggleUi(sound.isMuted());
  const useTouchUI = isTouchOrNarrowViewport();
  const rank = gameState.getPlayerRank();
  const latestNews = d.recentNews[0] ?? '';
  const curRoom = ui.getDojoScene()?.getCurrentRoom() ?? d.currentRoom;

  const rooms: Array<{ id: OverworldRoomId; label: string }> = [
    { id: 'dojo', label: 'DOJO' },
    { id: 'arena', label: 'ARENA' },
    { id: 'streets', label: 'STREETS' },
    {
      id: 'jail',
      label: d.inJail ? 'JAIL' : d.jailedRosterIds.length > 0 ? `JAIL (${d.jailedRosterIds.length})` : 'JAIL',
    },
    { id: 'bank', label: 'BANK' },
    { id: 'grocery', label: 'GROCERY' },
  ];
  const roomBarHtml = rooms
    .map(
      (r) =>
        `<button class="room-pill ${curRoom === r.id ? 'active' : ''}" data-travel-room="${r.id}" ${
          d.inJail && r.id !== 'jail' ? 'disabled' : ''
        }>${r.label}</button>`
    )
    .join('');

  const wantedStars = d.wantedLevel > 0 ? '★'.repeat(d.wantedLevel) : '';
  const moral = gameState.getMoralityInfo();
  const equippedWpn = gameState.getEquippedWeapon();
  const dojoScene = ui.getDojoScene();
  const pHp = dojoScene?.getPlayerHpInfo();
  const activeInfighting = dojoScene?.getActiveInfighting();
  const maxRoster = d.maxRosterSize || 4;
  const js = d.jailSentence;
  const jailClock = js ? formatSentenceClock(js.remainingSeconds) : '';

  // Contextual Interact Banner ONLY shown when standing near a station
  const interactHtml =
    ui.proximityTarget && !useTouchUI
      ? `
      <div class="jrpg-box interact-bar">
        <div style="min-width:0">
          <div style="color:var(--gold);font-weight:700;font-size:16px">▸ ${ui.proximityTarget.label}</div>
          <div style="color:#dce7ff;font-size:14px">${ui.proximityTarget.sublabel}</div>
        </div>
        <button id="btn-interact-now" class="btn-retro primary hud-btn-sm">OPEN [Z]</button>
      </div>
    `
      : '';

  const wpnShortLabel = equippedWpn
    ? `${equippedWpn.def.name.toUpperCase()} (${equippedWpn.owned.durability})`
    : 'WPN / GRAB';

  const canFight = fightsAllowed(curRoom);
  let bottomControlsHtml = '';
  if (useTouchUI) {
    // Compact, non-overlapping Virtual D-pad (bottom-left) + Context-sensitive Action Pad (bottom-right)
    const rightPadHtml =
      d.inJail && js
        ? `
          <div class="touch-action-pad">
            <button id="btn-ow-cellmate" class="touch-act-btn act-gold span-2">CELLMATE</button>
            <button id="btn-ow-breakout" class="touch-act-btn act-primary span-2">BREAKOUT (${jailClock})</button>
          </div>
        `
        : `
          <div class="touch-action-pad">
            ${
              activeInfighting
                ? `<button id="btn-ow-intervene" class="touch-act-btn act-primary span-2">⚠ INTERVENE</button>`
                : ui.proximityTarget
                  ? `<button id="btn-touch-interact" class="touch-act-btn act-gold span-2">OPEN ${ui.proximityTarget.label}</button>`
                  : ui.talkTarget
                    ? `<button id="btn-ow-talk" class="touch-act-btn act-gold span-2">TALK: ${ui.talkTarget.name.toUpperCase()}</button>`
                    : ''
            }
            ${cityItemButtonHtml(ui, 'touch-act-btn act-cyan span-2')}
            ${
              canFight
                ? `<button id="btn-ow-punch" class="touch-act-btn">PUNCH</button>
            <button id="btn-ow-kick" class="touch-act-btn act-cyan">KICK</button>
            <button id="btn-ow-weapon" class="touch-act-btn act-gold span-2">${wpnShortLabel}</button>`
                : ''
            }
          </div>
        `;

    bottomControlsHtml = `
      <div class="touch-controls-row">
        <div class="stick-slot"></div>
        ${rightPadHtml}
      </div>
    `;
  } else {
    // Clean compact desktop action strip
    bottomControlsHtml = `
      <div class="ow-desktop-actions">
        ${
          d.inJail && js
            ? `<span class="jrpg-box" style="padding:8px 12px;font-size:15px;color:#ff8a93;font-weight:700;border-color:var(--crimson)">⛓ SENTENCE ${jailClock} (#${js.offenseNumber})</span>
               <button id="btn-ow-cellmate" class="btn-retro gold hud-btn-sm">CELLMATE</button>
               <button id="btn-ow-breakout" class="btn-retro primary hud-btn-sm">BREAKOUT / BAIL</button>`
            : `${
                pHp && pHp.hp < pHp.maxHp
                  ? `<span class="jrpg-box" style="padding:8px 10px;font-size:15px;color:#ff8a93;font-weight:700">HP ${pHp.hp}/${pHp.maxHp}</span>`
                  : ''
              }
              ${cityItemButtonHtml(ui, 'btn-retro gold hud-btn-sm')}
              ${
                ui.talkTarget && !ui.proximityTarget
                  ? `<button id="btn-ow-talk" class="btn-retro gold hud-btn-sm">TALK TO ${ui.talkTarget.name.toUpperCase()} [Z]</button>`
                  : ''
              }
              ${
                canFight
                  ? `<button id="btn-ow-punch" class="btn-retro hud-btn-sm">PUNCH [J]</button>
              <button id="btn-ow-kick" class="btn-retro hud-btn-sm" style="border-color:var(--cyan)">KICK [K]</button>
              <button id="btn-ow-weapon" class="btn-retro hud-btn-sm" style="border-color:var(--gold)">${wpnShortLabel} [L]</button>`
                  : ''
              }
              ${
                activeInfighting
                  ? `<button id="btn-ow-intervene" class="btn-retro primary hud-btn-sm">⚠ INTERVENE!</button>`
                  : ''
              }`
        }
      </div>
    `;
  }

  const tickerText =
    d.inJail && js
      ? `⛓ LOCKED IN CELL #2 (${jailClock}) — Talk to Cellmate, Attempt Breakout, or Pay Bail.`
      : Date.now() < ui.newsShownUntil && latestNews
        ? latestNews
        : `NEXT: ${gameState.getNextObjectiveText()}`;

  const hudHtml = `
    <div class="ow-top-stack">
      <div class="hud-top-bar">
        <div class="jrpg-box hud-pill">
          <span class="hud-name">${d.champion ? '★ ' : ''}${d.stableName}</span>
          <span class="hud-stat"><span class="hud-stat-label">RANK</span>#${rank}</span>
          <span class="hud-stat"><span class="hud-gold">$${d.cash}</span></span>
          <span class="hud-stat"><span class="hud-stat-label pop-label">POP</span><span style="color:var(--cyan)">${d.popularity}</span></span>
          <span class="hud-stat hud-extra" title="Face & Heel Alignment">
            <span style="color:#2ed573;font-weight:700">F:${moral.face}</span>
            <span style="color:var(--muted)">/</span>
            <span style="color:#ff4757;font-weight:700">H:${moral.heel}</span>
          </span>
          <span class="hud-stat hud-extra"><span class="hud-stat-label">CREW</span>${gameState.getActiveRoster().length}/${maxRoster}</span>
          ${d.wantedLevel > 0 ? `<span class="wanted-badge">★${wantedStars}</span>` : ''}
          ${d.protectionMatches > 0 ? `<span class="badge-good">SEC x${d.protectionMatches}</span>` : ''}
        </div>
        <div class="hud-actions">
          <button id="btn-open-matches" class="btn-retro primary hud-btn-sm">MATCHES</button>
          <button id="btn-open-hub" class="btn-retro gold hud-btn-sm">MENU ☰</button>
          <button id="btn-toggle-mute" class="btn-retro hud-btn-sm" aria-label="${audio.label}" ${audio.disabled ? 'disabled' : ''}>${audio.icon}</button>
        </div>
      </div>
      <div class="room-nav-bar">${roomBarHtml}</div>
      ${tickerText ? `<div class="news-ticker">${tickerText}</div>` : ''}
    </div>
    <div class="ow-bottom-area">
      ${interactHtml}
      ${bottomControlsHtml}
    </div>
  `;
  // Rebuilding an unchanged HUD only costs frames and drops taps
  if (hudHtml === ui.lastHudHtml && ui.root.querySelector('.ow-top-stack')) return;
  ui.lastHudHtml = hudHtml;
  const roomScroll = ui.root.querySelector('.room-nav-bar')?.scrollLeft ?? 0;
  ui.root.innerHTML = hudHtml;
  const roomBar = ui.root.querySelector('.room-nav-bar');
  if (roomBar) roomBar.scrollLeft = roomScroll;

  document.getElementById('btn-ow-cellmate')?.addEventListener('click', () => {
    sound.unlock();
    sound.playSfx('sfx_menu_confirm');
    ui.openModal('jail_cellmate');
  });
  document.getElementById('btn-ow-breakout')?.addEventListener('click', () => {
    sound.unlock();
    sound.playSfx('sfx_menu_confirm');
    ui.openModal('jail_desk');
  });
  bindCityItemButton(ui);
  // These act on touch-down: the HUD can redraw mid-tap, and a click would be lost with the old button
  document.getElementById('btn-ow-talk')?.addEventListener('pointerdown', () => {
    sound.unlock();
    ui.getDojoScene()?.talkToNearest();
  });
  document.getElementById('btn-ow-punch')?.addEventListener('pointerdown', () => {
    sound.unlock();
    ui.getDojoScene()?.performOverworldAttack('punch');
  });
  document.getElementById('btn-ow-kick')?.addEventListener('pointerdown', () => {
    sound.unlock();
    ui.getDojoScene()?.performOverworldAttack('kick');
  });
  document.getElementById('btn-ow-weapon')?.addEventListener('pointerdown', () => {
    sound.unlock();
    ui.getDojoScene()?.performOverworldAttack('weapon');
  });
  document.getElementById('btn-ow-intervene')?.addEventListener('click', () => {
    sound.unlock();
    const inf = ui.getDojoScene()?.getActiveInfighting();
    if (inf) {
      ui.openModal('infighting', { infighting: inf });
    }
  });
  document.getElementById('btn-touch-interact')?.addEventListener('pointerdown', () => {
    sound.unlock();
    ui.getDojoScene()?.triggerNearestInteract();
  });

  // Stop pointerdown on HUD buttons from leaking through to Phaser canvas walk/click handlers
  ui.root.querySelectorAll<HTMLElement>('button, .jrpg-box, .room-nav-bar').forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-travel-room]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.unlock();
      sound.playSfx('sfx_menu_confirm');
      const room = btn.dataset.travelRoom as OverworldRoomId;
      ui.getDojoScene()?.switchRoom(room);
      ui.renderOverworldHUD();
    });
  });

  document.getElementById('btn-open-matches')?.addEventListener('click', () => {
    sound.unlock();
    sound.playSfx('sfx_menu_confirm');
    ui.openModal('matches');
  });
  document.getElementById('btn-open-hub')?.addEventListener('click', () => {
    sound.unlock();
    sound.playSfx('sfx_menu_confirm');
    ui.openModal('roster');
  });
  document.getElementById('btn-toggle-mute')?.addEventListener('click', () => {
    sound.unlock();
    sound.toggleMute();
    ui.renderOverworldHUD();
  });
  document.getElementById('btn-interact-now')?.addEventListener('click', () => {
    sound.unlock();
    ui.getDojoScene()?.triggerNearestInteract();
  });
}

export function isTouchOrNarrowViewport(): boolean {
  return Boolean(window.matchMedia?.('(pointer: coarse)').matches) || window.innerWidth <= 860;
}
